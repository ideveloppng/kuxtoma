'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import {
  getStoreByVendorId, getFashionStyles, getFashionCategories,
  getFashionMeasurementTemplates,
  createFashionStyle, updateFashionStyle, deleteFashionStyle,
} from '../../../../lib/firestore';
import type { FashionCategory, FashionMeasurementTemplate, FashionStyle } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { Input, Textarea } from '../../../../components/Input';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../../components/ConfirmProvider';
import Image from 'next/image';
import Link from 'next/link';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../../config/firebase';

type Draft = {
  name: string; description: string; basePrice: string;
  salePrice: string; estimatedDays: string; category: string;
  isFeatured: boolean; measurementTemplateId: string;
};
const EMPTY: Draft = { name: '', description: '', basePrice: '', salePrice: '', estimatedDays: '', category: '', isFeatured: false, measurementTemplateId: '' };

function resizeImage(file: File, maxPx = 1200): Promise<Blob> {
  return new Promise((resolve) => {
    const img = document.createElement('img');
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.82);
    };
    img.src = url;
  });
}

export default function FashionStylesPage() {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const [storeId, setStoreId] = useState('');
  const [styles, setStyles] = useState<FashionStyle[]>([]);
  const [categories, setCategories] = useState<FashionCategory[]>([]);
  const [measurementTemplates, setMeasurementTemplates] = useState<FashionMeasurementTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FashionStyle | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState('');
  const [togglingId, setTogglingId] = useState('');

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      const [sts, cats, tmps] = await Promise.all([getFashionStyles(s.id), getFashionCategories(s.id), getFashionMeasurementTemplates(s.id)]);
      setStyles(sts);
      setCategories(cats);
      setMeasurementTemplates(tmps);
      setLoading(false);
    });
  }, [user]);

  function openNew() {
    setEditing(null);
    setDraft(EMPTY);
    setImageFiles([]);
    setShowForm(true);
  }

  function openEdit(style: FashionStyle) {
    setEditing(style);
    setDraft({
      name: style.name,
      description: style.description ?? '',
      basePrice: String(style.basePrice),
      salePrice: style.salePrice ? String(style.salePrice) : '',
      estimatedDays: String(style.estimatedDays),
      category: style.category ?? '',
      isFeatured: style.isFeatured ?? false,
      measurementTemplateId: style.measurementTemplateId ?? '',
    });
    setImageFiles([]);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim() || !draft.basePrice || !draft.estimatedDays) {
      toast.error('Name, price, and estimated days are required.');
      return;
    }
    const salePrice = draft.salePrice ? Number(draft.salePrice) : undefined;
    if (salePrice !== undefined && salePrice >= Number(draft.basePrice)) {
      toast.error('Sale price must be less than base price.');
      return;
    }
    setSaving(true);
    try {
      let imageUrls: string[] = editing?.imageUrls ?? [];
      if (imageFiles.length > 0) {
        const uploads = await Promise.all(
          imageFiles.map(async (file, i) => {
            const blob = await resizeImage(file);
            const r = ref(storage, `stores/${storeId}/fashionStyles/${Date.now()}-${i}.jpg`);
            await uploadBytes(r, blob);
            return getDownloadURL(r);
          })
        );
        imageUrls = [...imageUrls, ...uploads];
      }

      const payload = {
        name: draft.name.trim(),
        ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
        basePrice: Number(draft.basePrice),
        ...(salePrice !== undefined ? { salePrice } : {}),
        estimatedDays: Number(draft.estimatedDays),
        ...(draft.category ? { category: draft.category } : {}),
        isFeatured: draft.isFeatured,
        ...(draft.measurementTemplateId ? { measurementTemplateId: draft.measurementTemplateId } : {}),
        imageUrls,
        isActive: editing?.isActive ?? true,
      };

      if (editing) {
        await updateFashionStyle(storeId, editing.id, payload);
        setStyles((prev) => prev.map((s) => s.id === editing.id ? { ...s, ...payload } : s));
        toast.success('Style updated');
      } else {
        const id = await createFashionStyle(storeId, payload);
        setStyles((prev) => [{ id, storeId, ...payload } as FashionStyle, ...prev]);
        toast.success('Style added');
      }
      setShowForm(false);
    } catch {
      toast.error('Failed to save style.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(style: FashionStyle) {
    if (togglingId) return;
    setTogglingId(style.id);
    try {
      await updateFashionStyle(storeId, style.id, { isActive: !style.isActive });
      setStyles((prev) => prev.map((s) => s.id === style.id ? { ...s, isActive: !s.isActive } : s));
    } finally {
      setTogglingId('');
    }
  }

  async function handleDelete(style: FashionStyle) {
    const ok = await confirmDialog({ title: 'Delete Style', message: `Delete "${style.name}"? This cannot be undone.`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeleting(style.id);
    try {
      await deleteFashionStyle(storeId, style.id);
      setStyles((prev) => prev.filter((s) => s.id !== style.id));
      toast.success('Style deleted');
    } catch {
      toast.error('Failed to delete.');
    } finally {
      setDeleting('');
    }
  }

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="field-label mb-1">Fashion</p>
          <h2 className="text-2xl font-medium tracking-tight text-ink">Styles</h2>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/vendor/fashion/categories" className="btn btn-secondary btn-sm">
            <span className="btn-label">Categories</span>
          </Link>
          <Button onClick={openNew}>Add Style</Button>
        </div>
      </div>

      {showForm && (
        <div className="rounded-ui border border-hairline bg-page">
          <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
            <p className="field-label text-ink">
              {editing ? 'Edit Style' : 'New Style'}
            </p>
            <button onClick={() => setShowForm(false)} className="text-muted hover:text-ink">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          <form onSubmit={handleSave}>
            <div className="px-6 py-5 space-y-4">
              <Input label="Style Name" required value={draft.name} onChange={(e) => setDraft(p => ({ ...p, name: e.target.value }))} />
              <Textarea label="Description" value={draft.description} onChange={(e) => setDraft(p => ({ ...p, description: e.target.value }))} />

              <div className="grid grid-cols-2 gap-4">
                <Input label="Base Price (₦)" type="number" required value={draft.basePrice} onChange={(e) => setDraft(p => ({ ...p, basePrice: e.target.value }))} />
                <Input label="Sale Price (₦), optional" type="number" value={draft.salePrice} onChange={(e) => setDraft(p => ({ ...p, salePrice: e.target.value }))} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input label="Estimated Days" type="number" required value={draft.estimatedDays} onChange={(e) => setDraft(p => ({ ...p, estimatedDays: e.target.value }))} />
                <div className="flex flex-col gap-1.5">
                  <label className="field-label text-ink">Category</label>
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft(p => ({ ...p, category: e.target.value }))}
                    className="rounded-ui border border-hairline bg-page px-4 py-3 text-sm focus:border-ink focus:outline-none"
                  >
                    <option value="">No category</option>
                    {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
              </div>

              {/* Measurement Template */}
              <div className="flex flex-col gap-1.5">
                <label className="field-label text-ink">Measurement Template</label>
                <select
                  value={draft.measurementTemplateId}
                  onChange={(e) => setDraft(p => ({ ...p, measurementTemplateId: e.target.value }))}
                  className="rounded-ui border border-hairline bg-page px-4 py-3 text-sm focus:border-ink focus:outline-none"
                >
                  <option value="">None (use defaults)</option>
                  {measurementTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                {measurementTemplates.length === 0 && (
                  <p className="text-[0.75rem] text-muted">
                    No templates yet, create them in <a href="/vendor/fashion/template" className="underline">Fabrics & Measurements</a>.
                  </p>
                )}
              </div>

              {/* Featured toggle */}
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <div
                  onClick={() => setDraft(p => ({ ...p, isFeatured: !p.isFeatured }))}
                  className={`relative h-6 w-10 flex-shrink-0 rounded-full transition-colors ${draft.isFeatured ? 'bg-ink' : 'bg-hairline'}`}
                >
                  <span className={`absolute top-1 h-4 w-4 rounded-full bg-page shadow transition-transform ${draft.isFeatured ? 'translate-x-5' : 'translate-x-1'}`} />
                </div>
                <div>
                  <p className="field-label text-ink">Featured Style</p>
                  <p className="text-[0.75rem] text-muted">Shown in Featured Styles sections on your storefront</p>
                </div>
              </label>

              <div className="flex flex-col gap-1.5">
                <label className="field-label text-ink">
                  Photos {editing && <span className="font-normal normal-case text-muted">(adds to existing)</span>}
                </label>
                <input
                  type="file" accept="image/*" multiple
                  onChange={(e) => setImageFiles(Array.from(e.target.files ?? []))}
                  className="rounded-ui border border-hairline bg-soft px-4 py-3 text-sm focus:border-ink focus:outline-none file:mr-4 file:rounded-full file:border-0 file:bg-ink file:px-3 file:py-1 file:text-[0.75rem] file:font-medium file:text-page"
                />
              </div>
              {editing && editing.imageUrls.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {editing.imageUrls.map((url, i) => (
                    <div key={i} className="relative h-16 w-16 overflow-hidden rounded-ui border border-hairline">
                      <Image src={url} alt="" fill className="object-cover" />
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 border-t border-hairline px-6 py-4">
              <Button type="submit" loading={saving}>
                {saving
                  ? (imageFiles.length > 0 ? 'Uploading photos' : 'Saving')
                  : (editing ? 'Save Changes' : 'Add Style')}
              </Button>
              <button type="button" onClick={() => setShowForm(false)} className="text-[0.8125rem] font-medium text-muted hover:text-ink">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {styles.length === 0 ? (
        <div className="rounded-ui border border-dashed border-hairline px-6 py-10 text-center">
          <p className="mb-1 text-sm font-medium text-ink">No styles yet</p>
          <p className="mb-4 text-xs text-muted">Add your first design style so customers can browse and place custom orders.</p>
          <Button onClick={openNew}>Add Your First Style</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {styles.map((style) => (
            <div key={style.id} className="flex items-start gap-4 rounded-ui border border-hairline bg-page p-4">
              {style.imageUrls[0] ? (
                <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-ui border border-hairline">
                  <Image src={style.imageUrls[0]} alt={style.name} fill className="object-cover" />
                </div>
              ) : (
                <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-ui border border-hairline bg-soft">
                  <span className="field-label">No photo</span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-start gap-2">
                  <p className="text-sm font-medium text-ink">{style.name}</p>
                  {style.isFeatured && (
                    <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-[0.6875rem] font-medium text-warning-strong">Featured</span>
                  )}
                  <span className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium ${style.isActive ? 'bg-success/15 text-success-strong' : 'bg-soft text-muted'}`}>
                    {style.isActive ? 'Active' : 'Hidden'}
                  </span>
                </div>
                {style.category && <p className="mb-1 text-[0.75rem] text-muted">{style.category}</p>}
                {style.description && <p className="mb-1.5 line-clamp-2 text-xs text-muted">{style.description}</p>}
                <p className="text-xs text-ink">
                  {style.salePrice ? (
                    <>
                      <span className="font-medium tnum text-danger-strong">₦{style.salePrice.toLocaleString()}</span>
                      <span className="ml-1.5 text-muted line-through tnum">₦{style.basePrice.toLocaleString()}</span>
                    </>
                  ) : (
                    <span className="font-medium tnum">₦{style.basePrice.toLocaleString()}</span>
                  )}
                  <span className="ml-2 text-muted">· ~{style.estimatedDays} days</span>
                  <span className="ml-2 text-muted">· {style.imageUrls.length} photo{style.imageUrls.length !== 1 ? 's' : ''}</span>
                </p>
              </div>
              <div className="flex flex-shrink-0 items-center gap-2">
                <button onClick={() => toggleActive(style)} disabled={togglingId === style.id} className="rounded-full border border-hairline px-3 py-1.5 text-[0.75rem] font-medium text-muted transition-colors hover:text-ink disabled:opacity-40">
                  {togglingId === style.id ? '…' : style.isActive ? 'Hide' : 'Show'}
                </button>
                <button onClick={() => openEdit(style)} className="rounded-full border border-hairline px-3 py-1.5 text-[0.75rem] font-medium text-muted transition-colors hover:text-ink">
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(style)}
                  disabled={deleting === style.id}
                  className="rounded-full border border-danger/30 px-3 py-1.5 text-[0.75rem] font-medium text-danger-strong transition-colors hover:opacity-80 disabled:opacity-40"
                >
                  {deleting === style.id ? '...' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
