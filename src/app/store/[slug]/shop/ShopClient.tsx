'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getProductsForStore, formatCurrency } from '../../../../lib/firestore';
import type { Product } from '../../../../lib/types';
import { useStore, useCart } from '../layout';
import ProductCard from '../ProductCard';
import Link from 'next/link';
import StarRating from '../../../../components/StarRating';

// ─── Types & helpers ──────────────────────────────────────────────────────────

type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'name-asc';
const SORT_LABELS: Record<SortKey, string> = {
  newest:       'Newest',
  'price-asc':  'Price: Low → High',
  'price-desc': 'Price: High → Low',
  'name-asc':   'Name: A → Z',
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

// ─── Price range slider ───────────────────────────────────────────────────────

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
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] font-bold text-[#0A0A0A]">{formatCurrency(lo)}</span>
        <span className="text-[11px] font-bold text-[#0A0A0A]">{formatCurrency(hi)}</span>
      </div>
      <div className="relative h-[3px] bg-[#E5E5E5] mx-2 my-3">
        <div className="absolute h-full bg-[#0A0A0A]" style={{ left: `${loPct}%`, right: `${100 - hiPct}%` }} />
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

// ─── Shop page ────────────────────────────────────────────────────────────────

const CONTAINER = 'max-w-7xl mx-auto px-5 sm:px-8 lg:px-12';

export default function ShopClient() {
  const params = useParams();
  const slug   = params.slug as string;
  const router = useRouter();
  const { store } = useStore();
  const { addItem } = useCart();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort]         = useState<SortKey>('newest');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 0]);
  const [priceMax, setPriceMax]     = useState(0);

  // Read URL params on mount to initialise filters
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const q   = p.get('search')   ?? '';
    const cat = p.get('category') ?? '';
    const s   = p.get('sort')     ?? '';
    if (q)   setSearch(q);
    if (cat) setCategory(cat);
    if (s && Object.keys(SORT_LABELS).includes(s)) setSort(s as SortKey);
  }, []);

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
      setLoading(false);
    });
  }, [store]);

  const categories = Array.from(new Set(products.map((p) => p.category).filter(Boolean))) as string[];

  const filtered = sortProducts(
    products.filter((p) => {
      const q = search.toLowerCase();
      const ep = effectivePrice(p);
      return (
        (!search || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) &&
        (!category || p.category === category) &&
        ep >= priceRange[0] &&
        ep <= priceRange[1]
      );
    }),
    sort
  );

  const hasFilters = !!(search || category || priceRange[1] < priceMax || sort !== 'newest');

  function clearAll() {
    setSearch('');
    setCategory('');
    setSort('newest');
    setPriceRange([0, priceMax]);
  }

  function handleAdd(p: Product) {
    if ((p.variants?.length ?? 0) > 0) {
      router.push(`/store/${slug}/product/${p.id}`);
      return;
    }
    addItem({ productId: p.id, name: p.name, price: p.salePrice ?? p.price, imageUrl: p.imageUrls[0], stock: p.stock });
  }

  return (
    <div className="bg-white min-h-screen">
      <div className={`${CONTAINER} py-8`}>

        {/* Back link */}
        <Link href={`/store/${slug}`}
          className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors mb-8">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
          Back to Store
        </Link>

        {/* Heading */}
        <div className="flex items-baseline justify-between mb-8">
          <h1 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
            {category || 'All Products'}
          </h1>
          {!loading && (
            <p className="text-[11px] text-[#AAAAAA] font-bold uppercase tracking-widest hidden sm:block">
              {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
            </p>
          )}
        </div>

        {/* Search + filters */}
        <div className="mb-8 space-y-4">
          {/* Search */}
          <div className="relative">
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 text-[#AAAAAA] pointer-events-none"
              width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input type="text" placeholder="Search products…" value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border border-[#E5E5E5] pl-11 pr-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors" />
          </div>

          {/* Category + Sort + Clear */}
          <div className="flex items-center gap-2">
            {categories.length > 0 && (
              <select value={category} onChange={(e) => setCategory(e.target.value)}
                className="flex-1 min-w-0 border border-[#E5E5E5] px-2 sm:px-3 py-2.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-widest bg-white text-[#737373] focus:outline-none focus:border-black truncate">
                <option value="">All Categories</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}
              className="flex-1 min-w-0 border border-[#E5E5E5] px-2 sm:px-3 py-2.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-widest bg-white text-[#737373] focus:outline-none focus:border-black">
              {(Object.entries(SORT_LABELS) as [SortKey, string][]).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
            {hasFilters && (
              <button onClick={clearAll}
                className="flex-shrink-0 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-black transition-colors underline underline-offset-2 whitespace-nowrap">
                Clear
              </button>
            )}
          </div>

          {/* Price range */}
          {priceMax > 0 && (
            <div className="bg-[#F9F9F9] border border-[#F0F0F0] px-5 py-4">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Price Range</p>
                {(priceRange[0] > 0 || priceRange[1] < priceMax) && (
                  <button onClick={() => setPriceRange([0, priceMax])}
                    className="text-[9px] font-bold uppercase tracking-widest text-[#737373] hover:text-black transition-colors">
                    Reset
                  </button>
                )}
              </div>
              <PriceRangeSlider min={0} max={priceMax} value={priceRange} onChange={setPriceRange} />
            </div>
          )}

          {!loading && (
            <p className="text-[11px] text-[#AAAAAA] font-bold uppercase tracking-widest sm:hidden">
              {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
            </p>
          )}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-[#F5F5F5] animate-pulse" style={{ aspectRatio: '3/4' }} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-28 text-center border border-[#F0F0F0]">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1" className="mb-5">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <p className="text-base font-bold text-[#0A0A0A] mb-1">No products found</p>
            <p className="text-sm text-[#737373] mb-6">Try adjusting your search or filters</p>
            {hasFilters && (
              <button onClick={clearAll}
                className="bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors">
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} onAdd={() => handleAdd(p)}
                href={`/store/${slug}/product/${p.id}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
