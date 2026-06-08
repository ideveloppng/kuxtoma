'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { getProductsForStore } from '../../../lib/firestore';
import type { Product } from '../../../lib/types';
import { useStore, useCart, useWishlist } from './layout';
import { formatCurrency } from '../../../lib/firestore';
import Image from 'next/image';

// ─── Shared container class ───────────────────────────────────────────────────
const CONTAINER = 'max-w-7xl mx-auto px-5 sm:px-8 lg:px-12';

// ─── Sort ─────────────────────────────────────────────────────────────────────
type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'name-asc';
const SORT_LABELS: Record<SortKey, string> = {
  newest:       'Newest',
  'price-asc':  'Price: Low → High',
  'price-desc': 'Price: High → Low',
  'name-asc':   'Name: A → Z',
};
function sortProducts(arr: Product[], s: SortKey) {
  return [...arr].sort((a, b) => {
    if (s === 'price-asc')  return a.price - b.price;
    if (s === 'price-desc') return b.price - a.price;
    if (s === 'name-asc')   return a.name.localeCompare(b.name);
    return 0;
  });
}

// ─── Price range slider ───────────────────────────────────────────────────────
function PriceRangeSlider({
  min, max, value, onChange,
}: {
  min: number; max: number;
  value: [number, number];
  onChange: (v: [number, number]) => void;
}) {
  if (max <= min) return null;
  const [lo, hi] = value;
  const range  = max - min;
  const step   = Math.max(100, Math.round(range / 200) * 100);
  const loPct  = ((lo - min) / range) * 100;
  const hiPct  = ((hi - min) / range) * 100;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] font-bold text-[#0A0A0A]">{formatCurrency(lo)}</span>
        <span className="text-[11px] font-bold text-[#0A0A0A]">{formatCurrency(hi)}</span>
      </div>
      <div className="relative h-[3px] bg-[#E5E5E5] mx-2 my-3">
        {/* Active fill */}
        <div
          className="absolute h-full bg-[#0A0A0A]"
          style={{ left: `${loPct}%`, right: `${100 - hiPct}%` }}
        />
        <input type="range" min={min} max={max} step={step} value={lo}
          onChange={(e) => onChange([Math.min(+e.target.value, hi - step), hi])}
          className="range-thumb" style={{ zIndex: lo > max - step ? 5 : 3 }}
        />
        <input type="range" min={min} max={max} step={step} value={hi}
          onChange={(e) => onChange([lo, Math.max(+e.target.value, lo + step)])}
          className="range-thumb" style={{ zIndex: 4 }}
        />
      </div>
    </div>
  );
}

// ─── Heart / wishlist button ──────────────────────────────────────────────────
function HeartButton({ productId, className = '' }: { productId: string; className?: string }) {
  const { isWishlisted, toggle } = useWishlist();
  const saved = isWishlisted(productId);
  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(productId); }}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      className={`w-8 h-8 flex items-center justify-center transition-colors ${className}`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill={saved ? '#0A0A0A' : 'none'} stroke="#0A0A0A" strokeWidth="1.8">
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
      </svg>
    </button>
  );
}

// ─── Product card ─────────────────────────────────────────────────────────────
function ProductCard({ product, onAdd, href }: { product: Product; onAdd: () => void; href: string }) {
  return (
    <a href={href} className="group bg-white flex flex-col cursor-pointer">
      {/* Image */}
      <div className="relative overflow-hidden bg-[#F5F5F5]" style={{ aspectRatio: '3/4' }}>
        {product.imageUrls[0] ? (
          <Image src={product.imageUrls[0]} alt={product.name} fill
            className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#CCCCCC]">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
              <rect x="3" y="3" width="18" height="18"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
            </svg>
            <p className="text-[9px] font-bold uppercase tracking-widest">No Image</p>
          </div>
        )}

        {/* Category badge */}
        {product.category && (
          <span className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2 py-1 text-[8px] font-bold uppercase tracking-widest text-[#737373]">
            {product.category}
          </span>
        )}

        {/* Stock badge */}
        {product.stock === 0 && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Sold Out</p>
          </div>
        )}
        {product.stock > 0 && product.stock <= 5 && (
          <span className="absolute top-3 right-3 bg-amber-500 text-white px-2 py-1 text-[8px] font-bold uppercase tracking-widest">
            {product.stock} left
          </span>
        )}

        {/* View product hover */}
        {product.stock > 0 && (
          <div className="absolute bottom-0 inset-x-0 bg-black/85 py-3 translate-y-full group-hover:translate-y-0 transition-transform duration-300">
            <p className="text-center text-[9px] font-bold uppercase tracking-[0.2em] text-white">View Product</p>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3 sm:p-4 flex flex-col flex-1">
        <p className="text-sm font-medium text-[#0A0A0A] leading-snug mb-2 line-clamp-2 flex-1">
          {product.name}
        </p>
        <div className="flex items-center justify-between mt-auto mb-3">
          <p className="text-base font-bold tracking-tight text-[#0A0A0A]">{formatCurrency(product.price)}</p>
          <HeartButton productId={product.id} className="text-[#737373] hover:text-[#0A0A0A] -mr-1" />
        </div>
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onAdd(); }}
          disabled={product.stock === 0}
          className="w-full border border-[#0A0A0A] text-[#0A0A0A] py-2.5 text-[10px] font-bold uppercase tracking-[0.15em] hover:bg-black hover:text-white transition-all duration-200 disabled:opacity-25 disabled:cursor-not-allowed disabled:border-[#E5E5E5]"
        >
          {product.stock === 0 ? 'Sold Out' : 'Add to Cart'}
        </button>
      </div>
    </a>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function StorefrontPage() {
  const params  = useParams();
  const slug    = params.slug as string;
  const { store }  = useStore();
  const { addItem } = useCart();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort]         = useState<SortKey>('newest');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 0]);
  const [priceMax, setPriceMax]     = useState(0);
  const [bannerLoaded, setBannerLoaded] = useState(false);

  useEffect(() => {
    if (!store) return;
    getProductsForStore(store.id).then((p) => {
      const active = p.filter((pr) => pr.isActive);
      setProducts(active);
      if (active.length) {
        const max = Math.ceil(Math.max(...active.map((x) => x.price)) / 1000) * 1000;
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
      return (
        (!search || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) &&
        (!category || p.category === category) &&
        p.price >= priceRange[0] &&
        p.price <= priceRange[1]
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
    addItem({ productId: p.id, name: p.name, price: p.price, imageUrl: p.imageUrls[0], stock: p.stock });
  }

  return (
    <div className="bg-white min-h-screen">

      {/* ── Store banner (optional, image-only strip) ──────────────────── */}
      {store?.bannerUrl && (
        <div className="relative w-full overflow-hidden bg-[#F5F5F5]" style={{ height: bannerLoaded ? '220px' : '0' }}>
          <Image
            src={store.bannerUrl}
            alt=""
            fill
            className="object-cover"
            priority
            onLoad={() => setBannerLoaded(true)}
          />
        </div>
      )}


      {/* ── Products section ──────────────────────────────────────────── */}
      <div className={`${CONTAINER} py-10 sm:py-12`}>

        {/* Filter bar */}
        <div className="mb-8 space-y-5">
          {/* Row 1: Search + Sort + Clear */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#AAAAAA]" width="14" height="14"
                viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input type="text" placeholder="Search products…" value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border border-[#E5E5E5] pl-9 pr-4 py-2.5 text-sm bg-white text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors" />
            </div>

            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}
              className="border border-[#E5E5E5] px-3 py-2.5 text-[11px] font-bold uppercase tracking-widest bg-white text-[#737373] focus:outline-none focus:border-black">
              {(Object.entries(SORT_LABELS) as [SortKey, string][]).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>

            {!loading && (
              <p className="text-[11px] text-[#AAAAAA] font-bold uppercase tracking-widest ml-auto hidden sm:block">
                {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
              </p>
            )}

            {hasFilters && (
              <button onClick={clearAll}
                className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-black transition-colors underline underline-offset-2">
                Clear all
              </button>
            )}
          </div>

          {/* Row 2: Category dropdown */}
          {categories.length > 0 && (
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border border-[#E5E5E5] px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest bg-white text-[#737373] focus:outline-none focus:border-black w-full sm:w-auto"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}

          {/* Row 3: Price range slider */}
          {priceMax > 0 && (
            <div className="bg-[#F9F9F9] border border-[#F0F0F0] px-5 py-4">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Price Range</p>
                {(priceRange[0] > 0 || priceRange[1] < priceMax) && (
                  <button
                    onClick={() => setPriceRange([0, priceMax])}
                    className="text-[9px] font-bold uppercase tracking-widest text-[#737373] hover:text-black transition-colors">
                    Reset
                  </button>
                )}
              </div>
              <PriceRangeSlider
                min={0} max={priceMax}
                value={priceRange}
                onChange={setPriceRange}
              />
            </div>
          )}

          {/* Mobile count */}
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
              <div key={i} className="bg-[#F5F5F5] animate-pulse" style={{ aspectRatio: '3/5' }} />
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
              <ProductCard key={p.id} product={p}
                onAdd={() => handleAdd(p)}
                href={`/store/${slug}/product/${p.id}`} />
            ))}
          </div>
        )}
      </div>

      {/* ── Footer ────────────────────────────────────────────────────── */}
      {store && (store.contactEmail || store.contactPhone || store.address || store.description) && (
        <footer className="border-t border-[#E5E5E5] bg-[#0A0A0A] mt-8 py-12">
          <div className={`${CONTAINER}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  {store.logoUrl && (
                    <div className="relative w-8 h-8 overflow-hidden border border-white/20">
                      <Image src={store.logoUrl} alt={store.name} fill className="object-cover" />
                    </div>
                  )}
                  <p className="text-[13px] font-bold tracking-tighter text-white">{store.name.toUpperCase()}</p>
                </div>
                {store.description && (
                  <p className="text-[11px] text-white/40 leading-relaxed">{store.description}</p>
                )}
              </div>
              {(store.contactEmail || store.contactPhone) && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 mb-4">Contact</p>
                  {store.contactEmail && <p className="text-sm text-white/70 mb-1">{store.contactEmail}</p>}
                  {store.contactPhone && <p className="text-sm text-white/70">{store.contactPhone}</p>}
                </div>
              )}
              {store.address && (
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 mb-4">Location</p>
                  <p className="text-sm text-white/70">{store.address}</p>
                </div>
              )}
            </div>
            <div className="border-t border-white/10 mt-8 pt-6">
              <p className="text-[10px] text-white/25 uppercase tracking-widest">
                Powered by Kuxtoma
              </p>
            </div>
          </div>
        </footer>
      )}

    </div>
  );
}
