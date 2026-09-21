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
import { useConfirm } from '../../../components/ConfirmProvider';

export default function VendorCategoriesPage() {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const [store, setStore]         = useState<Store | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading]     = useState(true);
  const [newName, setNewName]     = useState('');
  const [adding, setAdding]       = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName]   = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savingEditId, setSavingEditId] = useState<string | null>(null);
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
    if (savingEditId) return;
    const name = editName.trim();
    if (!name || !store) return;
    if (name === cat.name) { setEditingId(null); return; }
    if (categories.some((c) => c.id !== cat.id && c.name.toLowerCase() === name.toLowerCase())) {
      toast.error('A category with this name already exists');
      return;
    }
    setSavingEditId(cat.id);
    try {
      await updateCategory(store.id, cat.id, name);
      setCategories((prev) => prev.map((c) => c.id === cat.id ? { ...c, name } : c));
      setEditingId(null);
      toast.success('Category updated');
    } catch {
      toast.error('Failed to update');
    } finally {
      setSavingEditId(null);
    }
  }

  async function handleDelete(cat: Category) {
    if (!store) return;
    const ok = await confirmDialog({ title: 'Delete Category', message: `Delete "${cat.name}"? ${store?.storeType === 'restaurant' ? 'Items' : 'Products'} using this category will keep their existing value.`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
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
    return <div className="text-sm text-muted">Loading...</div>;
  }

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-ink">{store?.storeType === 'restaurant' ? 'Menu Categories' : 'Product Categories'}</h2>
        <p className="text-sm text-muted mt-1">
          Categories you create here appear in the {store?.storeType === 'restaurant' ? 'menu item' : 'product'} form dropdown.
        </p>
      </div>

      {/* Add category */}
      <form onSubmit={handleAdd} className="border border-hairline bg-page">
        <div className="px-5 py-4 border-b border-hairline">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink">Add Category</p>
        </div>
        <div className="px-5 py-4 flex items-center gap-3">
          <input
            ref={inputRef}
            type="text"
            placeholder={store?.storeType === 'restaurant' ? 'e.g. Starters, Rice Dishes, Grills, Drinks...' : 'e.g. Dresses, Electronics, Skincare...'}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink"
          />
          <Button type="submit" loading={adding} disabled={!newName.trim()}>
            Add
          </Button>
        </div>
      </form>

      {/* Category list */}
      <div className="border border-hairline bg-page">
        <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink">Your Categories</p>
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted">
            {categories.length} total
          </span>
        </div>

        {categories.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-muted">No categories yet. Add your first one above.</p>
          </div>
        ) : (
          <div className="divide-y divide-hairline">
            {categories.map((cat) => (
              <div key={cat.id} className="px-5 py-3 flex items-center gap-2">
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
                      className="flex-1 min-w-0 border border-ink px-3 py-2 text-sm bg-page text-ink focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap">
                      <Button size="sm" onClick={() => saveEdit(cat)} loading={savingEditId === cat.id}>Save</Button>
                      <Button size="sm" variant="secondary" onClick={() => setEditingId(null)} disabled={savingEditId === cat.id}>Cancel</Button>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Drag handle placeholder */}
                    <span className="text-muted select-none cursor-grab text-lg leading-none">⠿</span>
                    <p className="flex-1 min-w-0 text-sm text-ink font-medium truncate">{cat.name}</p>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {/* Desktop text buttons */}
                      <Button size="sm" variant="secondary" onClick={() => startEdit(cat)} className="hidden sm:inline-flex">
                        Rename
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDelete(cat)}
                        loading={deletingId === cat.id}
                        className="hidden sm:inline-flex"
                      >
                        Delete
                      </Button>
                      {/* Mobile icon-only buttons */}
                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        className="sm:hidden w-7 h-7 flex items-center justify-center border border-hairline hover:border-ink transition-colors"
                        aria-label="Rename"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        disabled={deletingId === cat.id}
                        className="sm:hidden w-7 h-7 flex items-center justify-center border border-hairline hover:border-danger hover:text-danger-strong transition-colors disabled:opacity-40"
                        aria-label="Delete"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                        </svg>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border border-hairline bg-page px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Note</p>
        <p className="text-[11px] text-muted leading-relaxed">
          Deleting a category does not remove it from existing products — those products keep their saved category value until manually edited.
        </p>
      </div>
    </div>
  );
}
