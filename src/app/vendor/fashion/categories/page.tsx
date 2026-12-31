'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import {
  getStoreByVendorId, getFashionCategories,
  createFashionCategory, updateFashionCategory, deleteFashionCategory,
} from '../../../../lib/firestore';
import type { FashionCategory } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../../components/ConfirmProvider';

export default function FashionCategoriesPage() {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const [storeId, setStoreId] = useState('');
  const [categories, setCategories] = useState<FashionCategory[]>([]);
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
      setCategories(await getFashionCategories(s.id));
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
      const id = await createFashionCategory(storeId, name);
      setCategories((prev) => [...prev, { id, storeId, name } as FashionCategory]);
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
      await updateFashionCategory(storeId, id, name);
      setCategories((prev) => prev.map((c) => c.id === id ? { ...c, name } : c));
      setEditingId(null);
      toast.success('Category updated');
    } catch {
      toast.error('Failed to update');
    } finally {
      setSaving('');
    }
  }

  async function handleDelete(cat: FashionCategory) {
    const ok = await confirmDialog({ title: 'Delete Category', message: `Delete "${cat.name}"? Styles using this category won't be affected.`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeleting(cat.id);
    try {
      await deleteFashionCategory(storeId, cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      toast.success('Category deleted');
    } catch {
      toast.error('Failed to delete');
    } finally {
      setDeleting('');
    }
  }

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-4 w-full">
      <div>
        <h1 className="kd-title">Style Categories</h1>
        <p className="mt-1 text-[0.8125rem] text-muted">Organise your styles and power category sections on your storefront.</p>
      </div>

      <div className="kd-two">
      {/* List */}
      <div className="kd-card">
        <div className="kd-card-head"><h2>Your categories</h2><span className="text-muted">{categories.length} in all</span></div>
        {categories.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-sm text-muted">No categories yet. Add your first one with the form.</p>
          </div>
        ) : (
          <div className="kd-names">{categories.map((cat) => (
            <div key={cat.id} className="flex items-center gap-2">
              {editingId === cat.id ? (
                <>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit(cat.id)}
                    autoFocus
                    className="flex-1 rounded-ui border border-hairline px-3 py-2 text-sm focus:border-ink focus:outline-none"
                  />
                  <button
                    onClick={() => handleSaveEdit(cat.id)}
                    disabled={saving === cat.id}
                    className="text-[0.8125rem] font-medium text-ink hover:text-muted disabled:opacity-40"
                  >
                    {saving === cat.id ? '…' : 'Save'}
                  </button>
                  <button onClick={() => setEditingId(null)} className="text-[0.8125rem] font-medium text-muted">
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <i>{cat.name.slice(0, 1)}</i>
                  <p className="min-w-0 flex-1 text-sm font-medium text-ink">{cat.name}</p>
                  <button
                    onClick={() => { setEditingId(cat.id); setEditName(cat.name); }}
                    className="rounded-full border border-hairline px-4 font-medium text-ink"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(cat)}
                    disabled={deleting === cat.id}
                    className="rounded-full border border-danger/30 px-4 font-medium text-danger-strong disabled:opacity-40"
                  >
                    {deleting === cat.id ? '…' : 'Delete'}
                  </button>
                </>
              )}
            </div>
          ))}</div>
        )}
      </div>
      {/* Add form */}
      <form onSubmit={handleAdd} className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-5 py-4"><p className="field-label text-ink">Add Category</p></div>
        <div className="flex items-end gap-3 px-5 pb-6 pt-4">
          <Input
            label=""
            placeholder="e.g. Ankara, Lace, Aso-oke, Casual…"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" loading={adding}>Add</Button>
        </div>
      </form>

      </div>
    </div>
  );
}
