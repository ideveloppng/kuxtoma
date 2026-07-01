'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore, getCategories } from '../../../../lib/firestore';
import type { Store, StoreSection, Category } from '../../../../lib/types';
import Button from '../../../../components/Button';
import toast from 'react-hot-toast';
import SettingsNav from '../_components/SettingsNav';

export default function SettingsSectionsPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSections, setSavingSections] = useState(false);
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newSection, setNewSection] = useState<{ title: string; type: StoreSection['type']; category: string; limit: string }>({ title: '', type: 'new_arrivals', category: '', limit: '8' });

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) {
        setSections(s.sections ?? []);
        getCategories(s.id).then(setCategories).catch(() => {});
      }
      setLoading(false);
    });
  }, [user]);

  async function saveSectionsConfig() {
    if (!store) return;
    setSavingSections(true);
    try {
      await updateStore(store.id, { sections });
      toast.success('Sections saved');
    } catch {
      toast.error('Failed to save sections');
    } finally {
      setSavingSections(false);
    }
  }

  function addSection() {
    const title = newSection.title.trim();
    if (!title) { toast.error('Enter a section title'); return; }
    if (newSection.type === 'category' && !newSection.category) { toast.error('Select a category'); return; }
    if (sections.some((s) => s.type === newSection.type && s.type !== 'category')) {
      toast.error('A section of this type already exists');
      return;
    }
    const s: StoreSection = {
      id: Date.now().toString(),
      title,
      type: newSection.type,
      ...(newSection.type === 'category' ? { category: newSection.category } : {}),
      limit: parseInt(newSection.limit, 10) || 8,
    };
    setSections((prev) => [...prev, s]);
    setNewSection({ title: '', type: 'new_arrivals', category: '', limit: '8' });
  }

  function moveSection(index: number, dir: -1 | 1) {
    setSections((prev) => {
      const next = [...prev];
      const swap = index + dir;
      if (swap < 0 || swap >= next.length) return prev;
      [next[index], next[swap]] = [next[swap], next[index]];
      return next;
    });
  }

  function removeSection(id: string) {
    setSections((prev) => prev.filter((s) => s.id !== id));
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Settings</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Storefront Sections</h2>
      </div>
      <SettingsNav />

      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Storefront Sections</p>
          <p className="text-[11px] text-[#737373] mt-1">
            Curated product carousels shown on your store homepage. Drag to reorder.
          </p>
        </div>
        <div className="px-6 py-5 space-y-5">
          {sections.length > 0 ? (
            <div className="divide-y divide-[#E5E5E5] border border-[#E5E5E5]">
              {sections.map((s, i) => (
                <div key={s.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex flex-col gap-0.5 flex-shrink-0">
                    <button type="button" onClick={() => moveSection(i, -1)} disabled={i === 0}
                      className="text-[#AAAAAA] hover:text-[#0A0A0A] disabled:opacity-20 leading-none text-[10px]">▲</button>
                    <button type="button" onClick={() => moveSection(i, 1)} disabled={i === sections.length - 1}
                      className="text-[#AAAAAA] hover:text-[#0A0A0A] disabled:opacity-20 leading-none text-[10px]">▼</button>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#0A0A0A] truncate">{s.title}</p>
                    <p className="text-[10px] text-[#737373]">
                      {s.type === 'new_arrivals' ? 'New Arrivals' :
                       s.type === 'featured'     ? 'Featured Products' :
                       s.type === 'on_sale'      ? 'On Sale' :
                       s.type === 'best_sellers' ? 'Best Sellers' :
                       `Category: ${s.category}`}
                      {' · '}{s.limit} products
                    </p>
                  </div>
                  <button type="button" onClick={() => removeSection(s.id)}
                    className="text-[#737373] hover:text-red-600 transition-colors flex-shrink-0">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
                      <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#737373]">No sections yet. Add one below.</p>
          )}

          <div className="border border-[#E5E5E5] bg-[#F9F9F9] px-4 py-4 space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Add Section</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Type</label>
                <select
                  value={newSection.type}
                  onChange={(e) => {
                    const t = e.target.value as StoreSection['type'];
                    const autoTitle: Record<string, string> = {
                      new_arrivals: 'New Arrivals',
                      featured: 'Featured Products',
                      on_sale: 'On Sale',
                      best_sellers: 'Best Sellers',
                    };
                    setNewSection((p) => ({ ...p, type: t, title: autoTitle[t] ?? p.title }));
                  }}
                  className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                >
                  <option value="new_arrivals">New Arrivals</option>
                  <option value="featured">Featured Products</option>
                  <option value="on_sale">On Sale</option>
                  <option value="best_sellers">Best Sellers</option>
                  <option value="category">By Category</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Section Title</label>
                <input
                  type="text"
                  placeholder="e.g. New Arrivals"
                  value={newSection.title}
                  onChange={(e) => setNewSection((p) => ({ ...p, title: e.target.value }))}
                  className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {newSection.type === 'category' && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Category</label>
                  <select
                    value={newSection.category}
                    onChange={(e) => setNewSection((p) => ({ ...p, category: e.target.value }))}
                    className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Max products</label>
                <input
                  type="number" min="2" max="20"
                  value={newSection.limit}
                  onChange={(e) => setNewSection((p) => ({ ...p, limit: e.target.value }))}
                  className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                />
              </div>
            </div>
            <button type="button" onClick={addSection}
              className="border border-[#0A0A0A] text-[#0A0A0A] px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent hover:border-accent hover:text-white transition-colors">
              + Add Section
            </button>
          </div>
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="button" onClick={saveSectionsConfig} loading={savingSections}>Save Sections</Button>
        </div>
      </div>
    </div>
  );
}
