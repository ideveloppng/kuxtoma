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

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Fashion</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Styles</h2>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/vendor/fashion/categories"
            className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] border border-[#E5E5E5] px-3 py-2"
          >
            Categories
          </Link>
          <Button onClick={openNew}>+ Add Style</Button>
        </div>
      </div>

      {showForm && (
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
              {editing ? 'Edit Style' : 'New Style'}
            </p>
            <button onClick={() => setShowForm(false)} className="text-[#737373] hover:text-[#0A0A0A]">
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
                <Input label="Sale Price (₦) — optional" type="number" value={draft.salePrice} onChange={(e) => setDraft(p => ({ ...p, salePrice: e.target.value }))} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input label="Estimated Days" type="number" required value={draft.estimatedDays} onChange={(e) => setDraft(p => ({ ...p, estimatedDays: e.target.value }))} />
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Category</label>
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft(p => ({ ...p, category: e.target.value }))}
                    className="border border-[#E5E5E5] px-4 py-3 text-sm bg-white focus:outline-none focus:border-black"
                  >
                    <option value="">— No category —</option>
                    {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
              </div>

              {/* Measurement Template */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Measurement Template</label>
                <select
                  value={draft.measurementTemplateId}
                  onChange={(e) => setDraft(p => ({ ...p, measurementTemplateId: e.target.value }))}
                  className="border border-[#E5E5E5] px-4 py-3 text-sm bg-white focus:outline-none focus:border-black"
                >
                  <option value="">— None (use defaults) —</option>
                  {measurementTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                {measurementTemplates.length === 0 && (
                  <p className="text-[10px] text-[#AAAAAA]">
                    No templates yet — create them in <a href="/vendor/fashion/template" className="underline">Fabrics & Measurements</a>.
                  </p>
                )}
              </div>

              {/* Featured toggle */}
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <div
                  onClick={() => setDraft(p => ({ ...p, isFeatured: !p.isFeatured }))}
                  className={`w-10 h-6 rounded-full transition-colors relative flex-shrink-0 ${draft.isFeatured ? 'bg-[#0A0A0A]' : 'bg-[#E5E5E5]'}`}
                >
                  <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${draft.isFeatured ? 'translate-x-5' : 'translate-x-1'}`} />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Featured Style</p>
                  <p className="text-[10px] text-[#737373]">Shown in Featured Styles sections on your storefront</p>
                </div>
              </label>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                  Photos {editing && <span className="font-normal normal-case text-[#737373]">(adds to existing)</span>}
                </label>
                <input
                  type="file" accept="image/*" multiple
                  onChange={(e) => setImageFiles(Array.from(e.target.files ?? []))}
                  className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black file:mr-4 file:border-0 file:bg-black file:text-white file:text-[10px] file:font-bold file:uppercase file:px-3 file:py-1"
                />
              </div>
              {editing && editing.imageUrls.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {editing.imageUrls.map((url, i) => (
                    <div key={i} className="relative w-16 h-16 border border-[#E5E5E5]">
                      <Image src={url} alt="" fill className="object-cover" />
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center gap-3">
              <Button type="submit" loading={saving}>
                {saving
                  ? (imageFiles.length > 0 ? 'Uploading photos…' : 'Saving…')
                  : (editing ? 'Save Changes' : 'Add Style')}
              </Button>
              <button type="button" onClick={() => setShowForm(false)} className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A]">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {styles.length === 0 ? (
        <div className="border border-dashed border-[#E5E5E5] px-6 py-10 text-center">
          <p className="text-sm font-bold text-[#0A0A0A] mb-1">No styles yet</p>
          <p className="text-xs text-[#737373] mb-4">Add your first design style so customers can browse and place custom orders.</p>
          <Button onClick={openNew}>Add Your First Style</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {styles.map((style) => (
            <div key={style.id} className="border border-[#E5E5E5] bg-white flex items-start gap-4 p-4">
              {style.imageUrls[0] ? (
                <div className="relative w-16 h-16 flex-shrink-0 border border-[#E5E5E5]">
                  <Image src={style.imageUrls[0]} alt={style.name} fill className="object-cover" />
                </div>
              ) : (
                <div className="w-16 h-16 flex-shrink-0 bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center">
                  <span className="text-[9px] text-[#737373] uppercase tracking-widest">No photo</span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2 mb-1 flex-wrap">
                  <p className="text-sm font-bold text-[#0A0A0A]">{style.name}</p>
                  {style.isFeatured && (
                    <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest bg-amber-100 text-amber-700">Featured</span>
                  )}
                  <span className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest ${style.isActive ? 'bg-green-100 text-green-700' : 'bg-[#F5F5F5] text-[#737373]'}`}>
                    {style.isActive ? 'Active' : 'Hidden'}
                  </span>
                </div>
                {style.category && <p className="text-[10px] text-[#AAAAAA] mb-1">{style.category}</p>}
                {style.description && <p className="text-xs text-[#737373] mb-1.5 line-clamp-2">{style.description}</p>}
                <p className="text-xs text-[#0A0A0A]">
                  {style.salePrice ? (
                    <>
                      <span className="font-bold text-red-600">₦{style.salePrice.toLocaleString()}</span>
                      <span className="text-[#AAAAAA] line-through ml-1.5">₦{style.basePrice.toLocaleString()}</span>
                    </>
                  ) : (
                    <span className="font-bold">₦{style.basePrice.toLocaleString()}</span>
                  )}
                  <span className="text-[#737373] ml-2">· ~{style.estimatedDays} days</span>
                  <span className="text-[#737373] ml-2">· {style.imageUrls.length} photo{style.imageUrls.length !== 1 ? 's' : ''}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button onClick={() => toggleActive(style)} disabled={togglingId === style.id} className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] border border-[#E5E5E5] px-2.5 py-1.5 transition-colors disabled:opacity-40">
                  {togglingId === style.id ? '…' : style.isActive ? 'Hide' : 'Show'}
                </button>
                <button onClick={() => openEdit(style)} className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] border border-[#E5E5E5] px-2.5 py-1.5 transition-colors">
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(style)}
                  disabled={deleting === style.id}
                  className="text-[10px] font-bold uppercase tracking-widest text-red-600 hover:text-red-700 border border-red-200 px-2.5 py-1.5 transition-colors disabled:opacity-40"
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
