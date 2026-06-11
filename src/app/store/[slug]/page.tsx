'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getProductsForStore, getActiveDiscountCodes } from '../../../lib/firestore';
import type { DiscountCode } from '../../../lib/types';
import type { Product } from '../../../lib/types';
import { useStore, useCart, useWishlist } from './layout';
import { formatCurrency } from '../../../lib/firestore';
import Image from 'next/image';
import StarRating from '../../../components/StarRating';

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

// ─── Heart button ─────────────────────────────────────────────────────────────
function HeartButton({ productId, className = '' }: { productId: string; className?: string }) {
  const { isWishlisted, toggle } = useWishlist();
  const saved = isWishlisted(productId);
  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(productId); }}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      className={`w-8 h-8 flex items-center justify-center transition-colors ${className}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill={saved ? 'white' : 'none'} stroke="white" strokeWidth="2">
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
      </svg>
    </button>
  );
}

// ─── Hero Slider ──────────────────────────────────────────────────────────────
function HeroSlider({ products, storeName, slug }: {
  products: Product[];
  storeName: string;
  slug: string;
}) {
  const slides = useMemo(() => {
    const withImages = products.filter((p) => p.imageUrls[0]);
    for (let i = withImages.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [withImages[i], withImages[j]] = [withImages[j], withImages[i]];
    }
    return withImages.slice(0, 6);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // intentionally empty — randomise once on mount, not on every render

  const router = useRouter();
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const goTo = useCallback((idx: number) => {
    if (animating) return;
    setAnimating(true);
    setCurrent(idx);
    setTimeout(() => setAnimating(false), 600);
  }, [animating]);

  const next = useCallback(() => goTo((current + 1) % slides.length), [current, goTo, slides.length]);
  const prev = useCallback(() => goTo((current - 1 + slides.length) % slides.length), [current, goTo, slides.length]);

  // Auto-advance
  useEffect(() => {
    if (slides.length <= 1) return;
    timerRef.current = setTimeout(next, 4500);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [current, next, slides.length]);

  if (slides.length === 0) return null;

  const slide = slides[current];

  return (
    <div className="relative w-full overflow-hidden bg-black" style={{ height: 'min(55vh, 480px)' }}>
      {/* Slides — clicking navigates to that product */}
      {slides.map((p, i) => (
        <div
          key={p.id}
          className="absolute inset-0 transition-opacity duration-700"
          style={{ opacity: i === current ? 1 : 0, zIndex: i === current ? 1 : 0 }}
        >
          <button
            className="absolute inset-0 w-full h-full cursor-pointer"
            onClick={() => router.push(`/store/${slug}/product/${p.id}`)}
            aria-label={`View ${p.name}`}
          >
            <Image
              src={p.imageUrls[0]}
              alt={p.name}
              fill
              className="object-cover"
              priority={i === 0}
            />
          </button>
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10 pointer-events-none" />
        </div>
      ))}

      {/* Store identity – top left */}
      <div className="absolute top-6 left-6 sm:top-8 sm:left-10 z-10">
        <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/60 mb-1">
          {storeName}
        </p>
      </div>

      {/* Slide counter – top right */}
      <div className="absolute top-6 right-6 sm:top-8 sm:right-10 z-10">
        <p className="text-[10px] font-bold text-white/50 tabular-nums tracking-widest">
          {String(current + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
        </p>
      </div>

      {/* Product info overlay – bottom */}
      <div className="absolute bottom-0 inset-x-0 z-10 px-6 sm:px-10 pb-10 sm:pb-12">
        <div className="flex items-end justify-between gap-4 max-w-7xl mx-auto">
          <div>
            {slide.category && (
              <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-white/50 mb-2">
                {slide.category}
              </p>
            )}
            <h2 className="text-2xl sm:text-4xl font-bold text-white leading-tight mb-2 max-w-lg">
              {slide.name}
            </h2>
            <p className="text-lg sm:text-2xl font-bold text-white/90">
              {formatCurrency(slide.price)}
            </p>
          </div>

          {/* Dot navigation */}
          <div className="flex flex-col items-center gap-1.5 pb-1">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => goTo(i)}
                aria-label={`Go to slide ${i + 1}`}
                className="w-[3px] rounded-full transition-all duration-300"
                style={{
                  height: i === current ? '24px' : '8px',
                  background: i === current ? 'white' : 'rgba(255,255,255,0.35)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Arrow controls */}
      {slides.length > 1 && (
        <>
          <button
            onClick={prev}
            aria-label="Previous slide"
            className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-black/60 backdrop-blur-sm border border-white/20 text-white transition-all"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>
          <button
            onClick={next}
            aria-label="Next slide"
            className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-black/60 backdrop-blur-sm border border-white/20 text-white transition-all"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </button>
        </>
      )}
    </div>
  );
}

// ─── Product card with overlay ────────────────────────────────────────────────
function ProductCard({ product, onAdd, href }: { product: Product; onAdd: () => void; href: string }) {
  return (
    <a href={href} className="group relative block overflow-hidden bg-[#F5F5F5] cursor-pointer" style={{ aspectRatio: '3/4' }}>
      {/* Image */}
      {product.imageUrls[0] ? (
        <Image
          src={product.imageUrls[0]}
          alt={product.name}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#CCCCCC]">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="3" y="3" width="18" height="18"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
          </svg>
          <p className="text-[9px] font-bold uppercase tracking-widest">No Image</p>
        </div>
      )}

      {/* Bottom gradient – tall enough to cover all overlay content */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

      {/* Top badges row – category left, stock right, never overlap */}
      <div className="absolute top-0 inset-x-0 z-10 flex items-start justify-between p-2 sm:p-3 gap-1">
        {product.category ? (
          <span className="bg-black/40 backdrop-blur-sm px-2 py-1 text-[8px] font-bold uppercase tracking-widest text-white/90 max-w-[55%] truncate">
            {product.category}
          </span>
        ) : <span />}

        {product.stock > 0 && product.stock <= 5 && (
          <span className="flex-shrink-0 bg-amber-500 text-white px-2 py-1 text-[8px] font-bold uppercase tracking-widest">
            {product.stock} left
          </span>
        )}
      </div>

      {/* Sold out overlay */}
      {product.stock === 0 && (
        <div className="absolute inset-0 z-10 bg-black/50 flex items-center justify-center">
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">Sold Out</p>
        </div>
      )}

      {/* Bottom overlay – name, price + wishlist, add to cart */}
      <div className="absolute bottom-0 inset-x-0 z-10 p-3 sm:p-4">
        <p className="text-[11px] sm:text-xs font-medium text-white/85 leading-snug mb-1.5 line-clamp-2">
          {product.name}
        </p>

        {/* Star rating */}
        {(product.reviewCount ?? 0) > 0 && (
          <div className="mb-1.5">
            <StarRating rating={product.avgRating ?? 0} count={product.reviewCount} size="sm" />
          </div>
        )}

        {/* Price row with wishlist */}
        <div className="flex items-center justify-between mb-2.5">
          <p className="text-sm font-bold text-white">{formatCurrency(product.price)}</p>
          <HeartButton productId={product.id} className="opacity-80 hover:opacity-100" />
        </div>

        {/* Add to cart – always visible */}
        {product.stock > 0 && (
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onAdd(); }}
            className="w-full bg-white text-black py-2 text-[9px] font-bold uppercase tracking-[0.15em] hover:bg-black hover:text-white transition-colors duration-200"
          >
            {(product.variants?.length ?? 0) > 0 ? 'Select Options' : 'Add to Cart'}
          </button>
        )}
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
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading]   = useState(true);
  const [promoCodes, setPromoCodes] = useState<DiscountCode[]>([]);
  const [search, setSearch]     = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort]         = useState<SortKey>('newest');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 0]);
  const [priceMax, setPriceMax]     = useState(0);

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
    getActiveDiscountCodes(store.id).then(setPromoCodes).catch(() => {});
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
    if ((p.variants?.length ?? 0) > 0) {
      router.push(`/store/${slug}/product/${p.id}`);
      return;
    }
    addItem({ productId: p.id, name: p.name, price: p.price, imageUrl: p.imageUrls[0], stock: p.stock });
  }

  return (
    <div className="bg-white min-h-screen">

      {/* ── Hero Slider ────────────────────────────────────────────────── */}
      {!loading && products.length > 0 && store && (
        <HeroSlider
          products={products}
          storeName={store.name}
          slug={slug}
        />
      )}

      {/* Loading hero skeleton */}
      {loading && (
        <div className="w-full bg-[#F0F0F0] animate-pulse" style={{ height: 'min(55vh, 480px)' }} />
      )}

      {/* ── Promo banner ──────────────────────────────────────────────── */}
      {promoCodes.length > 0 && (
        <div className="bg-[#0A0A0A] py-2.5 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-6 gap-y-1">
            {promoCodes.map((c) => (
              <span key={c.id} className="text-[11px] text-white/80 flex items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-white/40">Code</span>
                <span className="font-mono font-bold text-white tracking-wider">{c.code}</span>
                <span className="text-white/60">—</span>
                <span>
                  {c.type === 'percentage' ? `${c.value}% off` : `₦${c.value.toLocaleString('en-NG')} off`}
                  {c.minOrderAmount ? ` orders above ₦${c.minOrderAmount.toLocaleString('en-NG')}` : ''}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Products section ──────────────────────────────────────────── */}
      <div className={`${CONTAINER} py-10 sm:py-14`}>

        {/* Section heading */}
        <div className="flex items-baseline justify-between mb-8">
          <h2 className="text-[13px] font-bold uppercase tracking-[0.2em] text-[#0A0A0A]">
            {category || 'All Products'}
          </h2>
          {!loading && (
            <p className="text-[11px] text-[#AAAAAA] font-bold uppercase tracking-widest hidden sm:block">
              {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
            </p>
          )}
        </div>

        {/* Filter bar */}
        <div className="mb-8 space-y-5">
          {/* Row 1: Search */}
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#AAAAAA]" width="14" height="14"
              viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input type="text" placeholder="Search products…" value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border border-[#E5E5E5] pl-9 pr-4 py-2.5 text-sm bg-white text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors" />
          </div>

          {/* Row 2: Category + Sort (always side by side) + Clear */}
          <div className="flex items-center gap-2">
            {categories.length > 0 && (
              <select value={category} onChange={(e) => setCategory(e.target.value)}
                className="flex-1 min-w-0 border border-[#E5E5E5] px-2 sm:px-3 py-2.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-widest bg-white text-[#737373] focus:outline-none focus:border-black truncate">
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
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

          {/* Price range slider */}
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
