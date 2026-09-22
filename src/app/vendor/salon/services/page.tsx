'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../../config/firebase';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, getSalonServices, createSalonService, updateSalonService, deleteSalonService } from '../../../../lib/firestore';
import type { SalonService } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { Input, Textarea } from '../../../../components/Input';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../../components/ConfirmProvider';

type Draft = { name: string; category: string; description: string; price: string; salePrice: string; durationMinutes: string; isFeatured: boolean };
const EMPTY: Draft = { name: '', category: '', description: '', price: '', salePrice: '', durationMinutes: '60', isFeatured: false };

const SERVICE_CATEGORIES = ['Hair', 'Nails', 'Skin & Facials', 'Waxing', 'Massage', 'Makeup', 'Lashes & Brows', 'Other'];

async function resizeImage(file: File, maxDim = 1200): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.82);
    };
    img.src = URL.createObjectURL(file);
  });
}

export default function SalonServicesPage() {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const [storeId, setStoreId] = useState('');
  const [services, setServices] = useState<SalonService[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SalonService | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState('');
  const [togglingId, setTogglingId] = useState('');
  const [removingImageUrl, setRemovingImageUrl] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setServices(await getSalonServices(s.id));
      setLoading(false);
    });
  }, [user]);

  function openNew() {
    setEditing(null);
    setDraft(EMPTY);
    setImageFiles([]);
    setShowForm(true);
  }

  function openEdit(svc: SalonService) {
    setEditing(svc);
    setDraft({
      name: svc.name,
      category: svc.category,
      description: svc.description ?? '',
      price: String(svc.price),
      salePrice: svc.salePrice != null ? String(svc.salePrice) : '',
      durationMinutes: String(svc.durationMinutes),
      isFeatured: svc.isFeatured ?? false,
    });
    setImageFiles([]);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim() || !draft.category || !draft.price || !draft.durationMinutes) {
      toast.error('Name, category, price, and duration are required.');
      return;
    }
    setSaving(true);
    try {
      let imageUrls: string[] = editing?.imageUrls ?? [];
      if (imageFiles.length > 0) {
        const uploads = await Promise.all(
          imageFiles.map(async (file, i) => {
            const blob = await resizeImage(file);
            const r = ref(storage, `stores/${storeId}/salonServices/${Date.now()}-${i}.jpg`);
            await uploadBytes(r, blob, { contentType: 'image/jpeg' });
            return getDownloadURL(r);
          })
        );
        imageUrls = [...imageUrls, ...uploads];
      }

      const salePrice = draft.salePrice.trim() ? Number(draft.salePrice) : undefined;
      const payload = {
        name: draft.name.trim(),
        category: draft.category,
        ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
        price: Number(draft.price),
        ...(salePrice !== undefined ? { salePrice } : {}),
        durationMinutes: Number(draft.durationMinutes),
        imageUrls,
        isActive: editing?.isActive ?? true,
        isFeatured: draft.isFeatured,
      };

      if (editing) {
        await updateSalonService(storeId, editing.id, payload);
        setServices((p) => p.map((s) => s.id === editing.id ? { ...s, ...payload } : s));
        toast.success('Service updated');
      } else {
        const id = await createSalonService(storeId, payload);
        setServices((p) => [...p, { id, storeId, ...payload } as SalonService]);
        toast.success('Service added');
      }
      setShowForm(false);
    } catch {
      toast.error('Failed to save service.');
    } finally {
      setSaving(false);
    }
  }

  async function removeImage(url: string, svc: SalonService) {
    if (removingImageUrl) return;
    setRemovingImageUrl(url);
    try {
      const updated = (svc.imageUrls ?? []).filter((u) => u !== url);
      await updateSalonService(storeId, svc.id, { imageUrls: updated });
      setServices((p) => p.map((s) => s.id === svc.id ? { ...s, imageUrls: updated } : s));
      if (editing?.id === svc.id) setEditing((e) => e ? { ...e, imageUrls: updated } : e);
    } finally {
      setRemovingImageUrl('');
    }
  }

  async function toggleActive(svc: SalonService) {
    if (togglingId) return;
    setTogglingId(svc.id);
    try {
      await updateSalonService(storeId, svc.id, { isActive: !svc.isActive });
      setServices((p) => p.map((s) => s.id === svc.id ? { ...s, isActive: !s.isActive } : s));
    } finally {
      setTogglingId('');
    }
  }

  async function handleDelete(svc: SalonService) {
    const ok = await confirmDialog({ title: 'Delete Service', message: `Delete "${svc.name}"?`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeleting(svc.id);
    try {
      await deleteSalonService(storeId, svc.id);
      setServices((p) => p.filter((s) => s.id !== svc.id));
      toast.success('Service deleted');
    } catch {
      toast.error('Failed to delete.');
    } finally {
      setDeleting('');
    }
  }

  const grouped = services.reduce<Record<string, SalonService[]>>((acc, s) => {
    acc[s.category] = acc[s.category] ? [...acc[s.category], s] : [s];
    return acc;
  }, {});

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="field-label mb-1">Salon</p>
          <h2 className="text-2xl font-medium tracking-tight text-ink">Services</h2>
        </div>
        <Button onClick={openNew}>Add Service</Button>
      </div>

      {showForm && (
        <div className="rounded-ui border border-hairline bg-page">
          <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
            <p className="field-label text-ink">{editing ? 'Edit Service' : 'New Service'}</p>
            <button onClick={() => setShowForm(false)} className="text-muted hover:text-ink">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          <form onSubmit={handleSave}>
            <div className="px-6 py-5 space-y-4">
              <Input label="Service Name" required value={draft.name} onChange={(e) => setDraft(p => ({ ...p, name: e.target.value }))} />

              <div className="flex flex-col gap-1.5">
                <label className="field-label text-ink">Category</label>
                <select
                  value={draft.category}
                  onChange={(e) => setDraft(p => ({ ...p, category: e.target.value }))}
                  required
                  className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink focus:border-ink focus:outline-none"
                >
                  <option value="">Select category</option>
                  {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <Textarea label="Description (optional)" value={draft.description} onChange={(e) => setDraft(p => ({ ...p, description: e.target.value }))} />

              <div className="grid grid-cols-2 gap-4">
                <Input label="Price (₦)" type="number" required value={draft.price} onChange={(e) => setDraft(p => ({ ...p, price: e.target.value }))} />
                <Input label="Sale Price (₦, optional)" type="number" value={draft.salePrice} onChange={(e) => setDraft(p => ({ ...p, salePrice: e.target.value }))} />
              </div>

              <Input label="Duration (minutes)" type="number" required value={draft.durationMinutes} onChange={(e) => setDraft(p => ({ ...p, durationMinutes: e.target.value }))} />

              {/* Featured toggle */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <p className="field-label text-ink">Featured</p>
                  <p className="mt-0.5 text-[0.75rem] text-muted">Show in your Featured Services section</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDraft(p => ({ ...p, isFeatured: !p.isFeatured }))}
                  className={`relative h-6 w-10 flex-shrink-0 rounded-full transition-colors ${draft.isFeatured ? 'bg-ink' : 'bg-hairline'}`}
                >
                  <span className={`absolute top-1 h-4 w-4 rounded-full bg-page shadow transition-transform ${draft.isFeatured ? 'translate-x-5' : 'translate-x-1'}`} />
                </button>
              </div>

              {/* Images */}
              <div className="flex flex-col gap-2">
                <label className="field-label text-ink">
                  Photos {editing && (editing.imageUrls ?? []).length > 0 ? '(new photos add to existing)' : ''}
                </label>

                {/* Existing images */}
                {editing && (editing.imageUrls ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {editing.imageUrls!.map((url, i) => (
                      <div key={i} className="relative h-20 w-20">
                        <Image src={url} alt="" fill className="rounded-ui border border-hairline object-cover" />
                        <button
                          type="button"
                          onClick={() => removeImage(url, editing)}
                          disabled={!!removingImageUrl}
                          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-danger-strong text-xs text-page disabled:opacity-40"
                        >{removingImageUrl === url ? '…' : '×'}</button>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => setImageFiles(Array.from(e.target.files ?? []))}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-ui border border-dashed border-hairline px-4 py-3 text-left text-[0.8125rem] text-muted transition-colors hover:border-ink hover:text-ink"
                >
                  {imageFiles.length > 0
                    ? `${imageFiles.length} photo${imageFiles.length !== 1 ? 's' : ''} selected`
                    : 'Add photos'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-hairline px-6 py-4">
              <Button type="submit" loading={saving}>
                {saving
                  ? imageFiles.length > 0 ? 'Uploading' : 'Saving'
                  : editing ? 'Save Changes' : 'Add Service'}
              </Button>
              <button type="button" onClick={() => setShowForm(false)} className="text-[0.8125rem] font-medium text-muted hover:text-ink">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {services.length === 0 ? (
        <div className="rounded-ui border border-dashed border-hairline px-6 py-10 text-center">
          <p className="mb-1 text-sm font-medium text-ink">No services yet</p>
          <p className="mb-4 text-xs text-muted">Add the services you offer so customers can book appointments.</p>
          <Button onClick={openNew}>Add Your First Service</Button>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([category, svcs]) => (
            <div key={category}>
              <p className="field-label mb-2">{category}</p>
              <div className="space-y-2">
                {svcs.map((svc) => (
                  <div key={svc.id} className="flex items-center gap-4 rounded-ui border border-hairline bg-page px-4 py-3">
                    {/* Thumbnail */}
                    {(svc.imageUrls ?? []).length > 0 && (
                      <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-ui border border-hairline">
                        <Image src={svc.imageUrls![0]} alt={svc.name} fill className="object-cover" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="mb-0.5 flex items-center gap-2">
                        <p className="text-sm font-medium text-ink">{svc.name}</p>
                        <span className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium ${svc.isActive ? 'bg-success/15 text-success-strong' : 'bg-soft text-muted'}`}>
                          {svc.isActive ? 'Active' : 'Hidden'}
                        </span>
                        {svc.isFeatured && (
                          <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-[0.6875rem] font-medium text-warning-strong">Featured</span>
                        )}
                      </div>
                      {svc.description && <p className="mb-1 truncate text-xs text-muted">{svc.description}</p>}
                      <p className="text-xs text-ink">
                        {svc.salePrice != null ? (
                          <>
                            <span className="font-medium tnum text-danger-strong">₦{svc.salePrice.toLocaleString()}</span>
                            <span className="ml-1.5 text-muted line-through tnum">₦{svc.price.toLocaleString()}</span>
                          </>
                        ) : (
                          <span className="font-medium tnum">₦{svc.price.toLocaleString()}</span>
                        )}
                        <span className="ml-2 text-muted">· {svc.durationMinutes} min</span>
                        {(svc.imageUrls ?? []).length > 0 && (
                          <span className="ml-2 text-muted">· {svc.imageUrls!.length} photo{svc.imageUrls!.length !== 1 ? 's' : ''}</span>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-2">
                      <button onClick={() => toggleActive(svc)} disabled={togglingId === svc.id} className="rounded-full border border-hairline px-3 py-1.5 text-[0.75rem] font-medium text-muted hover:text-ink disabled:opacity-40">
                        {togglingId === svc.id ? '…' : svc.isActive ? 'Hide' : 'Show'}
                      </button>
                      <button onClick={() => openEdit(svc)} className="rounded-full border border-hairline px-3 py-1.5 text-[0.75rem] font-medium text-muted hover:text-ink">
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(svc)}
                        disabled={deleting === svc.id}
                        className="rounded-full border border-danger/30 px-3 py-1.5 text-[0.75rem] font-medium text-danger-strong disabled:opacity-40"
                      >
                        {deleting === svc.id ? '...' : 'Delete'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
