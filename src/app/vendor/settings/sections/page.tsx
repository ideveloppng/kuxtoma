'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore, getCategories, getFashionCategories, getSalonCategories } from '../../../../lib/firestore';
import type { Store, StoreSection, Category, FashionCategory, SalonCategory } from '../../../../lib/types';
import Button from '../../../../components/Button';
import toast from 'react-hot-toast';
import SettingsNav from '../_components/SettingsNav';

function mkId() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

function buildDefaultSections(storeType: string): StoreSection[] {
  if (storeType === 'fashion') {
    return [
      { id: mkId(), title: 'Featured Styles',  type: 'featured_styles',  limit: 8 },
      { id: mkId(), title: 'New Styles',        type: 'new_styles',        limit: 8 },
      { id: mkId(), title: 'On Sale',           type: 'on_sale_styles',    limit: 8 },
    ];
  }
  if (storeType === 'salon') {
    return [
      { id: mkId(), title: 'Featured Services', type: 'featured_services', limit: 8 },
      { id: mkId(), title: 'New Services',       type: 'new_services',      limit: 8 },
      { id: mkId(), title: 'On Sale',            type: 'on_sale_services',  limit: 8 },
    ];
  }
  return [
    { id: mkId(), title: 'New Arrivals',      type: 'new_arrivals',  limit: 8 },
    { id: mkId(), title: 'Featured Products', type: 'featured',      limit: 8 },
    { id: mkId(), title: 'On Sale',           type: 'on_sale',       limit: 8 },
    { id: mkId(), title: 'Best Sellers',      type: 'best_sellers',  limit: 8 },
  ];
}

// ─── Product section types ────────────────────────────────────────────────────
type ProductSectionType = 'new_arrivals' | 'featured' | 'category' | 'on_sale' | 'best_sellers';
const PRODUCT_TYPES: { value: ProductSectionType; label: string }[] = [
  { value: 'new_arrivals', label: 'New Arrivals' },
  { value: 'featured',     label: 'Featured Products' },
  { value: 'on_sale',      label: 'On Sale' },
  { value: 'best_sellers', label: 'Best Sellers' },
  { value: 'category',     label: 'By Category' },
];
const PRODUCT_AUTO_TITLE: Record<string, string> = {
  new_arrivals: 'New Arrivals',
  featured: 'Featured Products',
  on_sale: 'On Sale',
  best_sellers: 'Best Sellers',
};

// ─── Fashion section types ────────────────────────────────────────────────────
type FashionSectionType = 'featured_styles' | 'new_styles' | 'on_sale_styles' | 'category_styles';
const FASHION_TYPES: { value: FashionSectionType; label: string; desc: string }[] = [
  { value: 'featured_styles',  label: 'Featured Styles', desc: 'Highlight your best or most popular styles.' },
  { value: 'new_styles',       label: 'New Styles',      desc: 'Show the most recently added styles.' },
  { value: 'on_sale_styles',   label: 'On Sale',         desc: 'Styles with a discounted sale price.' },
  { value: 'category_styles',  label: 'By Category',     desc: 'Show styles from a specific category.' },
];
const FASHION_AUTO_TITLE: Record<string, string> = {
  featured_styles: 'Featured Styles',
  new_styles: 'New Styles',
  on_sale_styles: 'On Sale',
};

// ─── Salon section types ──────────────────────────────────────────────────────
type SalonSectionType = 'featured_services' | 'new_services' | 'on_sale_services' | 'category_services';
const SALON_TYPES: { value: SalonSectionType; label: string; desc: string }[] = [
  { value: 'featured_services',  label: 'Featured Services', desc: 'Highlight your most popular services.' },
  { value: 'new_services',       label: 'New Services',      desc: 'Show the most recently added services.' },
  { value: 'on_sale_services',   label: 'On Sale',           desc: 'Services with a discounted sale price.' },
  { value: 'category_services',  label: 'By Category',       desc: 'Show services from a specific category.' },
];
const SALON_AUTO_TITLE: Record<string, string> = {
  featured_services: 'Featured Services',
  new_services: 'New Services',
  on_sale_services: 'On Sale',
};

export default function SettingsSectionsPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSections, setSavingSections] = useState(false);
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [fashionCategories, setFashionCategories] = useState<FashionCategory[]>([]);
  const [salonCategories, setSalonCategories] = useState<SalonCategory[]>([]);

  // Product new-section state
  const [newProduct, setNewProduct] = useState<{ title: string; type: ProductSectionType; category: string; limit: string }>({
    title: 'New Arrivals', type: 'new_arrivals', category: '', limit: '8',
  });
  // Fashion new-section state
  const [newFashion, setNewFashion] = useState<{ title: string; type: FashionSectionType; category: string; limit: string }>({
    title: 'Featured Styles', type: 'featured_styles', category: '', limit: '8',
  });
  // Salon new-section state
  const [newSalon, setNewSalon] = useState<{ title: string; type: SalonSectionType; category: string; limit: string }>({
    title: 'Featured Services', type: 'featured_services', category: '', limit: '8',
  });

  const isFashion = store?.storeType === 'fashion';
  const isSalon = store?.storeType === 'salon';

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) {
        let existing = s.sections ?? [];
        // Auto-seed sections for stores that have none
        if (existing.length === 0) {
          existing = buildDefaultSections(s.storeType ?? 'storefront');
          await updateStore(s.id, { sections: existing }).catch(() => {});
        }
        setSections(existing);
        getCategories(s.id).then(setCategories).catch(() => {});
        getFashionCategories(s.id).then(setFashionCategories).catch(() => {});
        getSalonCategories(s.id).then(setSalonCategories).catch(() => {});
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

  function addProductSection() {
    const title = newProduct.title.trim();
    if (!title) { toast.error('Enter a section title'); return; }
    if (newProduct.type === 'category' && !newProduct.category) { toast.error('Select a category'); return; }
    if (sections.some((s) => s.type === newProduct.type && s.type !== 'category')) {
      toast.error('A section of this type already exists'); return;
    }
    setSections((prev) => [...prev, {
      id: Date.now().toString(),
      title,
      type: newProduct.type,
      ...(newProduct.type === 'category' ? { category: newProduct.category } : {}),
      limit: parseInt(newProduct.limit, 10) || 8,
    }]);
    setNewProduct({ title: 'New Arrivals', type: 'new_arrivals', category: '', limit: '8' });
  }

  function addFashionSection() {
    const title = newFashion.title.trim();
    if (!title) { toast.error('Enter a section title'); return; }
    if (newFashion.type === 'category_styles' && !newFashion.category) { toast.error('Select a category'); return; }
    if (newFashion.type !== 'category_styles' && sections.some((s) => s.type === newFashion.type)) {
      toast.error('A section of this type already exists'); return;
    }
    setSections((prev) => [...prev, {
      id: Date.now().toString(),
      title,
      type: newFashion.type,
      ...(newFashion.type === 'category_styles' ? { category: newFashion.category } : {}),
      limit: parseInt(newFashion.limit, 10) || 8,
    }]);
    setNewFashion({ title: 'Featured Styles', type: 'featured_styles', category: '', limit: '8' });
  }

  function addSalonSection() {
    const title = newSalon.title.trim();
    if (!title) { toast.error('Enter a section title'); return; }
    if (newSalon.type === 'category_services' && !newSalon.category) { toast.error('Select a category'); return; }
    if (newSalon.type !== 'category_services' && sections.some((s) => s.type === newSalon.type)) {
      toast.error('A section of this type already exists'); return;
    }
    setSections((prev) => [...prev, {
      id: Date.now().toString(),
      title,
      type: newSalon.type,
      ...(newSalon.type === 'category_services' ? { category: newSalon.category } : {}),
      limit: parseInt(newSalon.limit, 10) || 8,
    }]);
    setNewSalon({ title: 'Featured Services', type: 'featured_services', category: '', limit: '8' });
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

  function sectionTypeLabel(s: StoreSection) {
    if (s.type === 'featured_styles')   return 'Featured Styles';
    if (s.type === 'new_styles')        return 'New Styles';
    if (s.type === 'on_sale_styles')    return 'On Sale';
    if (s.type === 'category_styles')   return `Category: ${s.category}`;
    if (s.type === 'featured_services') return 'Featured Services';
    if (s.type === 'new_services')      return 'New Services';
    if (s.type === 'on_sale_services')  return 'On Sale';
    if (s.type === 'category_services') return `Category: ${s.category}`;
    if (s.type === 'new_arrivals')      return 'New Arrivals';
    if (s.type === 'featured')          return 'Featured Products';
    if (s.type === 'on_sale')           return 'On Sale';
    if (s.type === 'best_sellers')      return 'Best Sellers';
    return `Category: ${s.category}`;
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Settings</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
          {isFashion ? 'Style Sections' : isSalon ? 'Service Sections' : 'Storefront Sections'}
        </h2>
      </div>
      <SettingsNav />

      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
            {isFashion ? 'Style Sections' : isSalon ? 'Service Sections' : 'Storefront Sections'}
          </p>
          <p className="text-[11px] text-[#737373] mt-1">
            {isFashion
              ? 'Curated style groups shown on your fashion storefront homepage.'
              : isSalon
              ? 'Curated service groups shown on your salon storefront homepage.'
              : 'Curated product carousels shown on your store homepage. Drag to reorder.'}
          </p>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* ── Section list ────────────────────────────────────────── */}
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
                      {sectionTypeLabel(s)} · {s.limit} {isFashion ? 'styles' : isSalon ? 'services' : 'products'}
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

          {/* ── Add section form ─────────────────────────────────── */}
          <div className="border border-[#E5E5E5] bg-[#F9F9F9] px-4 py-4 space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Add Section</p>

            {isFashion ? (
              /* ── Fashion add form ─── */
              <>
                <div className="space-y-3">
                  {FASHION_TYPES.map((t) => (
                    <label key={t.value} className={`flex items-start gap-3 p-3 border cursor-pointer transition-colors ${
                      newFashion.type === t.value ? 'border-[#0A0A0A] bg-white' : 'border-[#E5E5E5] bg-white hover:border-[#0A0A0A]'
                    }`}>
                      <input
                        type="radio"
                        name="fashion-type"
                        value={t.value}
                        checked={newFashion.type === t.value}
                        onChange={() => setNewFashion((p) => ({
                          ...p,
                          type: t.value,
                          title: FASHION_AUTO_TITLE[t.value] ?? p.title,
                          category: '',
                        }))}
                        className="mt-0.5 flex-shrink-0"
                      />
                      <div>
                        <p className="text-[12px] font-bold text-[#0A0A0A]">{t.label}</p>
                        <p className="text-[10px] text-[#737373]">{t.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Section Title</label>
                    <input
                      type="text"
                      value={newFashion.title}
                      onChange={(e) => setNewFashion((p) => ({ ...p, title: e.target.value }))}
                      className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Max styles shown</label>
                    <input
                      type="number" min="2" max="20"
                      value={newFashion.limit}
                      onChange={(e) => setNewFashion((p) => ({ ...p, limit: e.target.value }))}
                      className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                  {newFashion.type === 'category_styles' && (
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Category</label>
                      <select
                        value={newFashion.category}
                        onChange={(e) => setNewFashion((p) => ({ ...p, category: e.target.value, title: e.target.value || p.title }))}
                        className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                      >
                        <option value="">Select category</option>
                        {fashionCategories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                      </select>
                      {fashionCategories.length === 0 && (
                        <p className="text-[10px] text-[#AAAAAA]">No categories yet — add them in Fashion → Categories.</p>
                      )}
                    </div>
                  )}
                </div>
                <button type="button" onClick={addFashionSection}
                  className="border border-[#0A0A0A] text-[#0A0A0A] px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent hover:border-accent hover:text-white transition-colors">
                  + Add Section
                </button>
              </>
            ) : isSalon ? (
              /* ── Salon add form ─── */
              <>
                <div className="space-y-3">
                  {SALON_TYPES.map((t) => (
                    <label key={t.value} className={`flex items-start gap-3 p-3 border cursor-pointer transition-colors ${
                      newSalon.type === t.value ? 'border-[#0A0A0A] bg-white' : 'border-[#E5E5E5] bg-white hover:border-[#0A0A0A]'
                    }`}>
                      <input
                        type="radio"
                        name="salon-type"
                        value={t.value}
                        checked={newSalon.type === t.value}
                        onChange={() => setNewSalon((p) => ({
                          ...p,
                          type: t.value,
                          title: SALON_AUTO_TITLE[t.value] ?? p.title,
                          category: '',
                        }))}
                        className="mt-0.5 flex-shrink-0"
                      />
                      <div>
                        <p className="text-[12px] font-bold text-[#0A0A0A]">{t.label}</p>
                        <p className="text-[10px] text-[#737373]">{t.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Section Title</label>
                    <input
                      type="text"
                      value={newSalon.title}
                      onChange={(e) => setNewSalon((p) => ({ ...p, title: e.target.value }))}
                      className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Max services shown</label>
                    <input
                      type="number" min="2" max="20"
                      value={newSalon.limit}
                      onChange={(e) => setNewSalon((p) => ({ ...p, limit: e.target.value }))}
                      className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                  {newSalon.type === 'category_services' && (
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Category</label>
                      <select
                        value={newSalon.category}
                        onChange={(e) => setNewSalon((p) => ({ ...p, category: e.target.value, title: e.target.value || p.title }))}
                        className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                      >
                        <option value="">Select category</option>
                        {salonCategories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                      </select>
                      {salonCategories.length === 0 && (
                        <p className="text-[10px] text-[#AAAAAA]">No categories yet — add them in Salon → Categories.</p>
                      )}
                    </div>
                  )}
                </div>
                <button type="button" onClick={addSalonSection}
                  className="border border-[#0A0A0A] text-[#0A0A0A] px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent hover:border-accent hover:text-white transition-colors">
                  + Add Section
                </button>
              </>
            ) : (
              /* ── Product add form ─── */
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Type</label>
                    <select
                      value={newProduct.type}
                      onChange={(e) => {
                        const t = e.target.value as ProductSectionType;
                        setNewProduct((p) => ({ ...p, type: t, title: PRODUCT_AUTO_TITLE[t] ?? p.title }));
                      }}
                      className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                    >
                      {PRODUCT_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Section Title</label>
                    <input
                      type="text"
                      placeholder="e.g. New Arrivals"
                      value={newProduct.title}
                      onChange={(e) => setNewProduct((p) => ({ ...p, title: e.target.value }))}
                      className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {newProduct.type === 'category' && (
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Category</label>
                      <select
                        value={newProduct.category}
                        onChange={(e) => setNewProduct((p) => ({ ...p, category: e.target.value }))}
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
                      value={newProduct.limit}
                      onChange={(e) => setNewProduct((p) => ({ ...p, limit: e.target.value }))}
                      className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                </div>
                <button type="button" onClick={addProductSection}
                  className="border border-[#0A0A0A] text-[#0A0A0A] px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent hover:border-accent hover:text-white transition-colors">
                  + Add Section
                </button>
              </>
            )}
          </div>
        </div>

        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="button" onClick={saveSectionsConfig} loading={savingSections}>Save Sections</Button>
        </div>
      </div>
    </div>
  );
}
