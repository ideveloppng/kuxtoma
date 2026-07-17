'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, getSalonServices, createSalonService, updateSalonService, deleteSalonService } from '../../../../lib/firestore';
import type { SalonService } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { Input, Textarea } from '../../../../components/Input';
import toast from 'react-hot-toast';

type Draft = { name: string; category: string; description: string; price: string; durationMinutes: string };
const EMPTY: Draft = { name: '', category: '', description: '', price: '', durationMinutes: '60' };

const SERVICE_CATEGORIES = ['Hair', 'Nails', 'Skin & Facials', 'Waxing', 'Massage', 'Makeup', 'Lashes & Brows', 'Other'];

export default function SalonServicesPage() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [services, setServices] = useState<SalonService[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SalonService | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState('');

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
    setShowForm(true);
  }

  function openEdit(svc: SalonService) {
    setEditing(svc);
    setDraft({ name: svc.name, category: svc.category, description: svc.description ?? '', price: String(svc.price), durationMinutes: String(svc.durationMinutes) });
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
      const payload = {
        name: draft.name.trim(),
        category: draft.category,
        description: draft.description.trim() || undefined,
        price: Number(draft.price),
        durationMinutes: Number(draft.durationMinutes),
        isActive: editing?.isActive ?? true,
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

  async function toggleActive(svc: SalonService) {
    await updateSalonService(storeId, svc.id, { isActive: !svc.isActive });
    setServices((p) => p.map((s) => s.id === svc.id ? { ...s, isActive: !s.isActive } : s));
  }

  async function handleDelete(svc: SalonService) {
    if (!confirm(`Delete "${svc.name}"?`)) return;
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

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Salon</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Services</h2>
        </div>
        <Button onClick={openNew}>+ Add Service</Button>
      </div>

      {showForm && (
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{editing ? 'Edit Service' : 'New Service'}</p>
            <button onClick={() => setShowForm(false)} className="text-[#737373] hover:text-[#0A0A0A]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          <form onSubmit={handleSave}>
            <div className="px-6 py-5 space-y-4">
              <Input label="Service Name" required value={draft.name} onChange={(e) => setDraft(p => ({ ...p, name: e.target.value }))} />
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Category</label>
                <select
                  value={draft.category}
                  onChange={(e) => setDraft(p => ({ ...p, category: e.target.value }))}
                  required
                  className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                >
                  <option value="">Select category</option>
                  {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <Textarea label="Description (optional)" value={draft.description} onChange={(e) => setDraft(p => ({ ...p, description: e.target.value }))} />
              <div className="grid grid-cols-2 gap-4">
                <Input label="Price (₦)" type="number" required value={draft.price} onChange={(e) => setDraft(p => ({ ...p, price: e.target.value }))} />
                <Input label="Duration (minutes)" type="number" required value={draft.durationMinutes} onChange={(e) => setDraft(p => ({ ...p, durationMinutes: e.target.value }))} />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center gap-3">
              <Button type="submit" loading={saving}>{editing ? 'Save Changes' : 'Add Service'}</Button>
              <button type="button" onClick={() => setShowForm(false)} className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A]">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {services.length === 0 ? (
        <div className="border border-dashed border-[#E5E5E5] px-6 py-10 text-center">
          <p className="text-sm font-bold text-[#0A0A0A] mb-1">No services yet</p>
          <p className="text-xs text-[#737373] mb-4">Add the services you offer so customers can book appointments.</p>
          <Button onClick={openNew}>Add Your First Service</Button>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([category, svcs]) => (
            <div key={category}>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">{category}</p>
              <div className="space-y-2">
                {svcs.map((svc) => (
                  <div key={svc.id} className="border border-[#E5E5E5] bg-white px-4 py-3 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="text-sm font-bold text-[#0A0A0A]">{svc.name}</p>
                        <span className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest ${svc.isActive ? 'bg-green-100 text-green-700' : 'bg-[#F5F5F5] text-[#737373]'}`}>
                          {svc.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                      {svc.description && <p className="text-xs text-[#737373] mb-1">{svc.description}</p>}
                      <p className="text-xs text-[#0A0A0A]">
                        <span className="font-bold">₦{svc.price.toLocaleString()}</span>
                        <span className="text-[#737373] ml-2">· {svc.durationMinutes} min</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button onClick={() => toggleActive(svc)} className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] border border-[#E5E5E5] px-2.5 py-1.5">
                        {svc.isActive ? 'Hide' : 'Show'}
                      </button>
                      <button onClick={() => openEdit(svc)} className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] border border-[#E5E5E5] px-2.5 py-1.5">
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(svc)}
                        disabled={deleting === svc.id}
                        className="text-[10px] font-bold uppercase tracking-widest text-red-600 border border-red-200 px-2.5 py-1.5 disabled:opacity-40"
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
