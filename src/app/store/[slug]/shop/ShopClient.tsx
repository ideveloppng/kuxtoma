'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { getProductsForStore, formatCurrency } from '../../../../lib/firestore';
import type { Product } from '../../../../lib/types';
import { useStore, useCart, useCategories } from '../layout';
import ProductCard from '../ProductCard';
import { StoreFooter } from '../_templates/parts';
import Link from 'next/link';

type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'name-asc';
const SORT_LABELS: Record<SortKey, string> = {
  newest:       'Newest',
  'price-asc':  'Price: low to high',
  'price-desc': 'Price: high to low',
  'name-asc':   'Name: A to Z',
};

const effectivePrice = (p: Product) => p.salePrice ?? p.price;

function sortProducts(arr: Product[], s: SortKey) {
  return [...arr].sort((a, b) => {
    if (s === 'price-asc')  return effectivePrice(a) - effectivePrice(b);
    if (s === 'price-desc') return effectivePrice(b) - effectivePrice(a);
    if (s === 'name-asc')   return a.name.localeCompare(b.name);
    return 0;
  });
}

function PriceRangeSlider({ min, max, value, onChange }: {
  min: number; max: number;
  value: [number, number];
  onChange: (v: [number, number]) => void;
}) {
  if (max <= min) return null;
  const [lo, hi] = value;
  const range = max - min;
  const step  = Math.max(100, Math.round(range / 200) * 100);
  const loPct = ((lo - min) / range) * 100;
  const hiPct = ((hi - min) / range) * 100;
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[0.75rem] font-medium text-[#0A0A0A] tnum">{formatCurrency(lo)}</span>
        <span className="text-[0.75rem] font-medium text-[#0A0A0A] tnum">{formatCurrency(hi)}</span>
      </div>
      <div className="relative h-[3px] bg-[#E5E5E5] mx-1 my-4">
        <div className="absolute h-full bg-[#0A0A0A]"
          style={{ left: `${loPct}%`, right: `${100 - hiPct}%` }} />
        <input type="range" min={min} max={max} step={step} value={lo}
          onChange={(e) => onChange([Math.min(+e.target.value, hi - step), hi])}
          className="range-thumb" style={{ zIndex: lo > max - step ? 5 : 3 }} />
        <input type="range" min={min} max={max} step={step} value={hi}
          onChange={(e) => onChange([lo, Math.max(+e.target.value, lo + step)])}
          className="range-thumb" style={{ zIndex: 4 }} />
      </div>
    </div>
  );
}

// ─── Sidebar filter panel content ─────────────────────────────────────────────
function FilterPanel({
  categories, category, setCategory,
  priceMax, priceRange, setPriceRange,
  inStock, setInStock,
  onClear, hasFilters,
}: {
  categories: string[];
  category: string;
  setCategory: (c: string) => void;
  priceMax: number;
  priceRange: [number, number];
  setPriceRange: (r: [number, number]) => void;
  inStock: boolean;
  setInStock: (v: boolean) => void;
  onClear: () => void;
  hasFilters: boolean;
}) {
  return (
    <div className="space-y-6">
      {/* Categories */}
      {categories.length > 0 && (
        <div>
          <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-3">Category</p>
          <ul className="space-y-0.5">
            <li>
              <button
                onClick={() => setCategory('')}
                className={`w-full text-left px-2 py-1.5 text-[12px] transition-colors ${
                  !category
                    ? 'font-bold text-[#0A0A0A] bg-[#F5F5F5]'
                    : 'text-[#737373] hover:text-[#0A0A0A]'
                }`}
              >
                All Products
              </button>
            </li>
            {categories.map((c) => (
              <li key={c}>
                <button
                  onClick={() => setCategory(c)}
                  className={`w-full text-left px-2 py-1.5 text-[12px] transition-colors ${
                    category === c
                      ? 'font-bold text-[#0A0A0A] bg-[#F5F5F5]'
                      : 'text-[#737373] hover:text-[#0A0A0A]'
                  }`}
                >
                  {c}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Price */}
      {priceMax > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Price</p>
            {(priceRange[0] > 0 || priceRange[1] < priceMax) && (
              <button onClick={() => setPriceRange([0, priceMax])}
                className="text-[0.625rem] font-medium uppercase tracking-[0.14em]r text-[#737373] hover:text-black transition-colors">
                Reset
              </button>
            )}
          </div>
          <PriceRangeSlider min={0} max={priceMax} value={priceRange} onChange={setPriceRange} />
        </div>
      )}

      {/* In-stock toggle */}
      <div className="flex items-center justify-between">
        <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373]">In Stock Only</p>
        <button
          role="switch"
          aria-checked={inStock}
          onClick={() => setInStock(!inStock)}
          className={`relative w-9 h-5 transition-colors ${inStock ? 'bg-[#0A0A0A]' : 'bg-[#E5E5E5]'}`}
        >
          <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white transition-transform  rounded-full ${inStock ? 'translate-x-4' : ''}`} />
        </button>
      </div>

      {/* Clear all */}
      {hasFilters && (
        <button onClick={onClear}
          className="w-full border border-[#E5E5E5] py-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:border-black hover:text-black transition-colors rounded-lg">
          Clear All Filters
        </button>
      )}
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const CONTAINER = 'max-w-7xl mx-auto px-5 sm:px-8 lg:px-12';

export default function ShopClient() {
  const params = useParams();
  const slug   = params.slug as string;
  const router = useRouter();
  const { store } = useStore();
  useEffect(() => {
    if (store?.storeType === 'restaurant') router.replace(`/${slug}`);
  }, [store?.storeType, slug, router]);
  const { addItem } = useCart();
  const { setCategories } = useCategories();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort]         = useState<SortKey>('newest');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 0]);
  const [priceMax, setPriceMax]     = useState(0);
  const [inStock, setInStock]       = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Follow the address, so category links and the header search also work from this page
  const searchParams = useSearchParams();
  useEffect(() => {
    setSearch(searchParams.get('search') ?? '');
    setCategory(searchParams.get('category') ?? '');
    const s = searchParams.get('sort') ?? '';
    if (s && Object.keys(SORT_LABELS).includes(s)) setSort(s as SortKey);
  }, [searchParams]);

  useEffect(() => {
    if (!store) return;
    getProductsForStore(store.id).then((p) => {
      const active = p.filter((pr) => pr.isActive);
      setProducts(active);
      if (active.length) {
        const max = Math.ceil(Math.max(...active.map((x) => effectivePrice(x))) / 1000) * 1000;
        setPriceMax(max);
        setPriceRange([0, max]);
      }
      const cats = Array.from(new Set(active.map((pr) => pr.category).filter(Boolean))) as string[];
      setCategories(cats);
      setLoading(false);
    });
  }, [store, setCategories]);

  const categories = Array.from(new Set(products.map((p) => p.category).filter(Boolean))) as string[];

  const filtered = sortProducts(
    products.filter((p) => {
      const q  = search.toLowerCase();
      const ep = effectivePrice(p);
      return (
        (!search || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) &&
        (!category || p.category === category) &&
        ep >= priceRange[0] &&
        ep <= priceRange[1] &&
        (!inStock || p.stock > 0)
      );
    }),
    sort,
  );

  const hasFilters = !!(search || category || priceRange[1] < priceMax || sort !== 'newest' || inStock);

  function clearAll() {
    setSearch('');
    setCategory('');
    setSort('newest');
    setPriceRange([0, priceMax]);
    setInStock(false);
    setMobileFiltersOpen(false);
  }

  function handleAdd(p: Product) {
    if ((p.variants?.length ?? 0) > 0) {
      router.push(`/${slug}/product/${p.id}`);
      return;
    }
    addItem({ productId: p.id, name: p.name, price: p.salePrice ?? p.price, imageUrl: p.imageUrls[0], stock: p.stock });
  }

  const filterProps = {
    categories, category, setCategory,
    priceMax, priceRange, setPriceRange,
    inStock, setInStock,
    onClear: clearAll, hasFilters,
  };

  return (
    <div className="bg-white min-h-screen">
      <div className={`${CONTAINER} py-8`}>

        {/* Back link */}
        <Link href={`/${slug}`}
          className="inline-flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors mb-8">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
          Back to Store
        </Link>

        {/* ── Top bar ───────────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-medium tracking-tight text-[#0A0A0A]">
              {category || 'All Products'}
            </h1>
            {!loading && (
              <p className="text-[0.75rem] text-[#737373] font-medium uppercase tracking-[0.14em] mt-0.5">
                {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            {/* Mobile filter button */}
            <button
              onClick={() => setMobileFiltersOpen(true)}
              className="rounded-full lg:hidden flex items-center gap-2 border border-[#E5E5E5] px-3 py-2 text-[0.75rem] font-medium text-[#737373] hover:border-black hover:text-black transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/>
              </svg>
              Filter
              {hasFilters && <span className="w-1.5 h-1.5 bg-black rounded-full" />}
            </button>

            {/* Sort */}
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-full border border-[#E5E5E5] px-3 py-2 text-[0.75rem] sm:text-[0.75rem] font-medium bg-white text-[#737373] focus:outline-none focus:border-black">
              {(Object.entries(SORT_LABELS) as [SortKey, string][]).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </div>
        </div>

        {/* ── Search bar (full width) ───────────────────────────────────────────── */}
        <div className="kt-shop-search relative mb-8">
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 text-[#737373] pointer-events-none"
            width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="text"
            placeholder="Search products…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full border border-[#E5E5E5] pl-11 pr-10 py-3 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors rounded-lg"
          />
          {search && (
            <button onClick={() => setSearch('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-[#737373] hover:text-black transition-colors"
              aria-label="Clear search">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          )}
        </div>

        {/* ── Main layout: sidebar + grid ───────────────────────────────────────── */}
        <div className="flex gap-10">

          {/* Desktop sidebar */}
          <aside className="hidden lg:block w-52 flex-shrink-0">
            <FilterPanel {...filterProps} />
          </aside>

          {/* Product grid */}
          <div className="flex-1 min-w-0">
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
                {[...Array(9)].map((_, i) => (
                  <div key={i} className="bg-[#F5F5F5] animate-pulse rounded-lg" style={{ aspectRatio: '3/4' }} />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-28 text-center border border-[#F0F0F0] rounded-lg">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1" className="mb-5">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <p className="text-base font-medium text-[#0A0A0A] mb-1">No products found</p>
                <p className="text-sm text-[#737373] mb-6">Try adjusting your search or filters</p>
                {hasFilters && (
                  <button onClick={clearAll}
                    className="rounded-full bg-black text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-black/80 transition-colors">
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="kt-grid kt-grid-shop">
                {filtered.map((p) => (
                  <ProductCard key={p.id} product={p} onAdd={() => handleAdd(p)}
                    href={`/${slug}/product/${p.id}`} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {store && <StoreFooter store={store} slug={slug} />}

      {/* ── Mobile filter drawer ──────────────────────────────────────────────── */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileFiltersOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-72 bg-white shadow-xl flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E5E5]">
              <h2 className="text-sm font-medium tracking-tight text-[#0A0A0A]">Filters</h2>
              <button onClick={() => setMobileFiltersOpen(false)}
                className="text-[#737373] hover:text-black transition-colors" aria-label="Close filters">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5">
              <FilterPanel {...filterProps} />
            </div>
            <div className="px-5 py-4 border-t border-[#E5E5E5]">
              <button
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full bg-black text-white py-3 text-[0.6875rem] font-medium uppercase tracking-[0.14em] hover:bg-black/80 transition-colors rounded-full"
              >
                Show {filtered.length} Result{filtered.length !== 1 ? 's' : ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
