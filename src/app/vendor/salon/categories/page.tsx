'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import {
  getStoreByVendorId, getSalonCategories,
  createSalonCategory, updateSalonCategory, deleteSalonCategory,
} from '../../../../lib/firestore';
import type { SalonCategory } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../../components/ConfirmProvider';

export default function SalonCategoriesPage() {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const [storeId, setStoreId] = useState('');
  const [categories, setCategories] = useState<SalonCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [saving, setSaving] = useState('');
  const [deleting, setDeleting] = useState('');

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setCategories(await getSalonCategories(s.id));
      setLoading(false);
    });
  }, [user]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      toast.error('Category already exists');
      return;
    }
    setAdding(true);
    try {
      const id = await createSalonCategory(storeId, name);
      setCategories((prev) => [...prev, { id, name } as SalonCategory]);
      setNewName('');
      toast.success('Category added');
    } catch {
      toast.error('Failed to add category');
    } finally {
      setAdding(false);
    }
  }

  async function handleSaveEdit(id: string) {
    const name = editName.trim();
    if (!name) return;
    setSaving(id);
    try {
      await updateSalonCategory(storeId, id, name);
      setCategories((prev) => prev.map((c) => c.id === id ? { ...c, name } : c));
      setEditingId(null);
      toast.success('Category updated');
    } catch {
      toast.error('Failed to update');
    } finally {
      setSaving('');
    }
  }

  async function handleDelete(cat: SalonCategory) {
    const ok = await confirmDialog({ title: 'Delete Category', message: `Delete "${cat.name}"? Services using this category won't be affected.`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeleting(cat.id);
    try {
      await deleteSalonCategory(storeId, cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      toast.success('Category deleted');
    } catch {
      toast.error('Failed to delete');
    } finally {
      setDeleting('');
    }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Salon</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Service Categories</h2>
        <p className="text-[11px] text-[#737373] mt-1">Organise your services and power category sections on your storefront.</p>
      </div>

      <form onSubmit={handleAdd} className="border border-[#E5E5E5] bg-white px-6 py-5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-4">Add Category</p>
        <div className="flex gap-3">
          <Input
            label=""
            placeholder="e.g. Hair, Nails, Skin, Lashes…"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" loading={adding}>Add</Button>
        </div>
      </form>

      <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
        {categories.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-sm text-[#737373]">No categories yet. Add your first one above.</p>
          </div>
        ) : (
          categories.map((cat) => (
            <div key={cat.id} className="px-6 py-4 flex items-center gap-4">
              {editingId === cat.id ? (
                <>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit(cat.id)}
                    autoFocus
                    className="flex-1 border border-[#E5E5E5] px-3 py-2 text-sm focus:outline-none focus:border-black"
                  />
                  <button
                    onClick={() => handleSaveEdit(cat.id)}
                    disabled={saving === cat.id}
                    className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] hover:text-[#737373] disabled:opacity-40"
                  >
                    {saving === cat.id ? '…' : 'Save'}
                  </button>
                  <button onClick={() => setEditingId(null)} className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <p className="flex-1 text-sm font-bold text-[#0A0A0A]">{cat.name}</p>
                  <button
                    onClick={() => { setEditingId(cat.id); setEditName(cat.name); }}
                    className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(cat)}
                    disabled={deleting === cat.id}
                    className="text-[10px] font-bold uppercase tracking-widest text-red-600 hover:text-red-700 transition-colors disabled:opacity-40"
                  >
                    {deleting === cat.id ? '…' : 'Delete'}
                  </button>
                </>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
