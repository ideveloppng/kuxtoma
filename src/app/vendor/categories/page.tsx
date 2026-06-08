'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../../../lib/firestore';
import type { Store, Category } from '../../../lib/types';
import Button from '../../../components/Button';
import toast from 'react-hot-toast';

export default function VendorCategoriesPage() {
  const { user } = useAuth();
  const [store, setStore]         = useState<Store | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading]     = useState(true);
  const [newName, setNewName]     = useState('');
  const [adding, setAdding]       = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName]   = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) setCategories(await getCategories(s.id));
      setLoading(false);
    });
  }, [user]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name || !store) return;
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      toast.error('A category with this name already exists');
      return;
    }
    setAdding(true);
    try {
      const id = await createCategory(store.id, name);
      setCategories((prev) => [...prev, { id, name, createdAt: null as never }]);
      setNewName('');
      toast.success(`"${name}" added`);
      inputRef.current?.focus();
    } catch {
      toast.error('Failed to add category');
    } finally {
      setAdding(false);
    }
  }

  function startEdit(cat: Category) {
    setEditingId(cat.id);
    setEditName(cat.name);
  }

  async function saveEdit(cat: Category) {
    const name = editName.trim();
    if (!name || !store) return;
    if (name === cat.name) { setEditingId(null); return; }
    if (categories.some((c) => c.id !== cat.id && c.name.toLowerCase() === name.toLowerCase())) {
      toast.error('A category with this name already exists');
      return;
    }
    try {
      await updateCategory(store.id, cat.id, name);
      setCategories((prev) => prev.map((c) => c.id === cat.id ? { ...c, name } : c));
      setEditingId(null);
      toast.success('Category updated');
    } catch {
      toast.error('Failed to update');
    }
  }

  async function handleDelete(cat: Category) {
    if (!store) return;
    if (!window.confirm(`Delete "${cat.name}"? Products using this category will keep their existing value.`)) return;
    setDeletingId(cat.id);
    try {
      await deleteCategory(store.id, cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      toast.success(`"${cat.name}" deleted`);
    } catch {
      toast.error('Failed to delete');
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return <div className="text-sm text-[#737373]">Loading...</div>;
  }

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Product Categories</h2>
        <p className="text-sm text-[#737373] mt-1">
          Categories you create here appear in the product form dropdown.
        </p>
      </div>

      {/* Add category */}
      <form onSubmit={handleAdd} className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Add Category</p>
        </div>
        <div className="px-5 py-4 flex items-center gap-3">
          <input
            ref={inputRef}
            type="text"
            placeholder="e.g. Dresses, Electronics, Skincare..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black"
          />
          <Button type="submit" loading={adding} disabled={!newName.trim()}>
            Add
          </Button>
        </div>
      </form>

      {/* Category list */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Your Categories</p>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
            {categories.length} total
          </span>
        </div>

        {categories.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-[#737373]">No categories yet. Add your first one above.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {categories.map((cat) => (
              <div key={cat.id} className="px-5 py-3 flex items-center gap-3">
                {editingId === cat.id ? (
                  <>
                    <input
                      autoFocus
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit(cat);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="flex-1 border border-black px-3 py-2 text-sm bg-white text-[#0A0A0A] focus:outline-none"
                    />
                    <Button size="sm" onClick={() => saveEdit(cat)}>Save</Button>
                    <Button size="sm" variant="secondary" onClick={() => setEditingId(null)}>Cancel</Button>
                  </>
                ) : (
                  <>
                    {/* Drag handle placeholder */}
                    <span className="text-[#CCCCCC] select-none cursor-grab text-lg leading-none">⠿</span>
                    <p className="flex-1 text-sm text-[#0A0A0A] font-medium">{cat.name}</p>
                    <Button size="sm" variant="secondary" onClick={() => startEdit(cat)}>
                      Rename
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDelete(cat)}
                      loading={deletingId === cat.id}
                    >
                      Delete
                    </Button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border border-[#E5E5E5] bg-white px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Note</p>
        <p className="text-[11px] text-[#737373] leading-relaxed">
          Deleting a category does not remove it from existing products — those products keep their saved category value until manually edited.
        </p>
      </div>
    </div>
  );
}
