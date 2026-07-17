'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getProductsForStore, getActiveDiscountCodes, formatCurrency } from '../../../lib/firestore';
import type { DiscountCode, Product, StoreSection } from '../../../lib/types';
import ProductCard from './ProductCard';
import SalonStorefront from './SalonStorefront';

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getSectionProducts(products: Product[], section: StoreSection): Product[] {
  let pool: Product[];
  if (section.type === 'new_arrivals') {
    pool = [...products].sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
  } else if (section.type === 'featured') {
    pool = products.filter((p) => p.isFeatured);
  } else if (section.type === 'on_sale') {
    pool = products.filter((p) => p.salePrice !== undefined);
  } else if (section.type === 'best_sellers') {
    pool = [...products].sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0)).filter((p) => (p.reviewCount ?? 0) > 0);
    if (!pool.length) pool = shuffleArray(products); // fallback: show random products if no reviews yet
  } else {
    pool = products.filter((p) => p.category === section.category);
  }
  const limit = section.limit ?? 8;
  if (section.type === 'new_arrivals' || section.type === 'best_sellers') return pool.slice(0, limit);
  return shuffleArray(pool).slice(0, limit);
}
import { useStore, useCart } from './layout';
import Image from 'next/image';
import FashionStorefront from './FashionStorefront';

const CONTAINER = 'max-w-7xl mx-auto px-5 sm:px-8 lg:px-12';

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
            onClick={() => router.push(`/${slug}/product/${p.id}`)}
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
            {slide.salePrice !== undefined ? (
              <div className="flex items-baseline gap-3">
                <p className="text-lg sm:text-2xl font-bold text-white">{formatCurrency(slide.salePrice)}</p>
                <p className="text-sm sm:text-base text-white/50 line-through">{formatCurrency(slide.price)}</p>
              </div>
            ) : (
              <p className="text-lg sm:text-2xl font-bold text-white/90">{formatCurrency(slide.price)}</p>
            )}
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

// ─── Section carousel with scroll arrows ─────────────────────────────────────
function SectionCarousel({ title, items, onViewAll, slug, onAdd }: {
  title: string;
  items: Product[];
  onViewAll: () => void;
  slug: string;
  onAdd: (p: Product) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canLeft,  setCanLeft]  = useState(false);
  const [canRight, setCanRight] = useState(true);

  function sync() {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  }

  useEffect(() => {
    const t = setTimeout(sync, 60); // wait for layout
    return () => clearTimeout(t);
  }, [items]);

  function scroll(dir: 1 | -1) {
    const el = scrollRef.current;
    if (!el) return;
    const card = el.querySelector('[data-card]');
    const w = card ? card.getBoundingClientRect().width : 180;
    el.scrollBy({ left: dir * (w + 12) * 2, behavior: 'smooth' });
  }

  return (
    <div className={`${CONTAINER} pt-10`}>
      {/* Header — title + view all */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-[13px] font-bold uppercase tracking-[0.2em] text-[#0A0A0A]">{title}</h2>
        <button onClick={onViewAll}
          className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">
          View All →
        </button>
      </div>

      {/* Carousel */}
      <div
        ref={scrollRef}
        onScroll={sync}
        className="flex gap-3 overflow-x-auto scrollbar-hide snap-x snap-mandatory pb-2"
      >
        {items.map((p) => (
          <div key={p.id} data-card className="flex-none w-[calc(50%-6px)] sm:w-[calc(33.333%-8px)] lg:w-[calc(25%-9px)] snap-start">
            <ProductCard product={p} onAdd={() => onAdd(p)} href={`/${slug}/product/${p.id}`} />
          </div>
        ))}
      </div>

      {/* Arrows — below carousel, flush left and right */}
      <div className="flex items-center justify-between mt-4">
        <button
          onClick={() => scroll(-1)}
          aria-label="Scroll left"
          className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest transition-all ${
            canLeft ? 'text-[#0A0A0A]' : 'text-[#CCCCCC] cursor-default'
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Prev
        </button>
        <button
          onClick={() => scroll(1)}
          aria-label="Scroll right"
          className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest transition-all ${
            canRight ? 'text-[#0A0A0A]' : 'text-[#CCCCCC] cursor-default'
          }`}
        >
          Next
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </button>
      </div>
    </div>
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
  const [showPromoPopup, setShowPromoPopup] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!store) return;
    getProductsForStore(store.id).then((p) => {
      setProducts(p.filter((pr) => pr.isActive));
      setLoading(false);
    });
    getActiveDiscountCodes(store.id).then(setPromoCodes).catch(() => {});
  }, [store]);

  // Show promo popup once per session
  useEffect(() => {
    if (!promoCodes.length) return;
    const key = `promo_shown_${slug}`;
    if (sessionStorage.getItem(key)) return;
    const t = setTimeout(() => {
      setShowPromoPopup(true);
      sessionStorage.setItem(key, '1');
    }, 1500);
    return () => clearTimeout(t);
  }, [promoCodes, slug]);

  function handleCopyCode(code: string) {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  }

  function handleAdd(p: Product) {
    if ((p.variants?.length ?? 0) > 0) {
      router.push(`/${slug}/product/${p.id}`);
      return;
    }
    addItem({ productId: p.id, name: p.name, price: p.salePrice ?? p.price, imageUrl: p.imageUrls[0], stock: p.stock });
  }

  function goToShop(params: Record<string, string> = {}) {
    const q = new URLSearchParams(params).toString();
    router.push(`/store/${slug}/shop${q ? `?${q}` : ''}`);
  }

  // Memoize section data so shuffle order is stable across re-renders
  const sectionData = useMemo(() => {
    if (!products.length) return { autoFeatured: null, configured: [] };
    const configured = store?.sections ?? [];
    const hasFeaturedSection = configured.some((s) => s.type === 'featured');
    const featuredPool = shuffleArray(products.filter((p) => p.isFeatured)).slice(0, 8);
    return {
      autoFeatured: !hasFeaturedSection && featuredPool.length ? featuredPool : null,
      configured: configured
        .map((s) => ({ ...s, items: getSectionProducts(products, s) }))
        .filter((s) => s.items.length > 0),
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, store?.sections]); // intentional — re-shuffle only when products or sections change

  const annColor = store?.announcementColor ?? 'black';
  const annBg =
    annColor === 'red'   ? 'bg-red-600 text-white' :
    annColor === 'green' ? 'bg-green-600 text-white' :
    annColor === 'amber' ? 'bg-amber-500 text-black' :
    annColor === 'blue'  ? 'bg-blue-600 text-white' :
    'bg-[#0A0A0A] text-white';

  const rectBanners = store?.promoBanners?.filter((b) => b.shape === 'rectangular') ?? [];
  const sqBanners   = store?.promoBanners?.filter((b) => b.shape === 'square') ?? [];

  if (store?.storeType === 'fashion') return <FashionStorefront />;
  if (store?.storeType === 'salon') return <SalonStorefront />;

  return (
    <div className="bg-white min-h-screen">

      {/* ── Announcement bar ──────────────────────────────────────────── */}
      {store?.announcementText && (
        <div className={`${annBg} py-2.5 px-4 text-center text-[12px] font-medium tracking-wide`}>
          {store.announcementText}
        </div>
      )}

      {/* ── Search bar (above hero) ────────────────────────────────────── */}
      <div className="bg-white border-b border-[#E5E5E5]">
        <div className={`${CONTAINER} py-3`}>
          <form onSubmit={(e) => { e.preventDefault(); goToShop(search.trim() ? { search: search.trim() } : {}); }}
            className="flex gap-2">
            <div className="relative flex-1">
              <svg className="absolute left-4 top-1/2 -translate-y-1/2 text-[#AAAAAA] pointer-events-none" width="15" height="15"
                viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                type="text"
                placeholder="Search products…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border border-[#E5E5E5] pl-11 pr-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors"
              />
            </div>
            <button type="submit"
              className="bg-black text-white px-5 py-3 text-[10px] font-bold uppercase tracking-[0.15em] hover:bg-black/80 transition-colors flex-shrink-0">
              Search
            </button>
          </form>
        </div>
      </div>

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

      {/* ── Category pills slider ─────────────────────────────────────── */}
      {!loading && (() => {
        const cats = Array.from(new Set(products.map((p) => p.category).filter(Boolean))) as string[];
        if (!cats.length) return null;
        return (
          <div className="border-b border-[#E5E5E5] bg-white">
            <div className={`${CONTAINER} py-3`}>
              <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                {cats.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => goToShop({ category: cat })}
                    className="flex-none px-4 py-2 border border-[#E5E5E5] text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:border-black hover:text-[#0A0A0A] transition-colors whitespace-nowrap bg-white"
                  >
                    {cat}
                  </button>
                ))}
                <button
                  onClick={() => goToShop()}
                  className="flex-none px-4 py-2 border border-[#E5E5E5] text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:border-black hover:text-[#0A0A0A] transition-colors whitespace-nowrap bg-white"
                >
                  All →
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Promo image banners ───────────────────────────────────────── */}
      {(rectBanners.length > 0 || sqBanners.length > 0) && (
        <div className={CONTAINER}>
          <div className="py-6 space-y-4">
            {/* Rectangular banners — full-width strips */}
            {rectBanners.length > 0 && (
              <div className="space-y-3">
                {rectBanners.map((b) => {
                  const img = (
                    <div className="relative w-full overflow-hidden" style={{ aspectRatio: '4/1' }}>
                      <Image src={b.url} alt="" fill className="object-cover" />
                    </div>
                  );
                  return b.link ? (
                    <a key={b.id} href={b.link} className="block hover:opacity-95 transition-opacity">{img}</a>
                  ) : (
                    <div key={b.id}>{img}</div>
                  );
                })}
              </div>
            )}
            {/* Square banners — responsive grid */}
            {sqBanners.length > 0 && (
              <div className={`grid gap-3 ${
                sqBanners.length === 1 ? 'grid-cols-1 max-w-xs' :
                sqBanners.length === 2 ? 'grid-cols-2' :
                'grid-cols-2 sm:grid-cols-3'
              }`}>
                {sqBanners.map((b) => {
                  const img = (
                    <div className="relative aspect-square overflow-hidden">
                      <Image src={b.url} alt="" fill className="object-cover" />
                    </div>
                  );
                  return b.link ? (
                    <a key={b.id} href={b.link} className="block hover:opacity-90 transition-opacity">{img}</a>
                  ) : (
                    <div key={b.id}>{img}</div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Promo banner ──────────────────────────────────────────────── */}
      {promoCodes.length > 0 && (
        <div className="bg-[#0A0A0A]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/40 flex-shrink-0">
                Use a code at checkout
              </p>
              <div className="flex flex-wrap gap-2">
                {promoCodes.map((c) => (
                  <div key={c.id} className="flex items-center gap-2 border border-white/10 bg-white/5 px-3 py-1.5">
                    <span className="font-mono font-bold text-[12px] text-white tracking-wider">{c.code}</span>
                    <span className="text-white/30 text-[10px]">·</span>
                    <span className="text-[11px] text-white/60">
                      {c.type === 'percentage' ? `${c.value}% off` : `₦${c.value.toLocaleString('en-NG')} off`}
                      {c.minOrderAmount ? ` orders above ₦${c.minOrderAmount.toLocaleString('en-NG')}` : ''}
                    </span>
                    <button
                      onClick={() => handleCopyCode(c.code)}
                      className={`ml-1 text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 border transition-all flex-shrink-0 ${
                        copiedCode === c.code
                          ? 'bg-white text-black border-white'
                          : 'border-white/20 text-white/50 hover:border-white/60 hover:text-white'
                      }`}
                    >
                      {copiedCode === c.code ? '✓ Copied' : 'Copy'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Promo popup ───────────────────────────────────────────────── */}
      {showPromoPopup && promoCodes.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowPromoPopup(false)}
          />
          <div className="relative bg-white w-full max-w-sm border border-[#E5E5E5] shadow-xl">
            {/* Header */}
            <div className="px-6 pt-6 pb-4 border-b border-[#E5E5E5]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#AAAAAA] mb-1">
                    Exclusive Offers
                  </p>
                  <h3 className="text-xl font-bold tracking-tighter text-[#0A0A0A]">
                    Promo Codes
                  </h3>
                  <p className="text-[11px] text-[#737373] mt-1 leading-relaxed">
                    Copy a code and paste it at checkout to save.
                  </p>
                </div>
                <button
                  onClick={() => setShowPromoPopup(false)}
                  className="text-[#AAAAAA] hover:text-[#0A0A0A] transition-colors text-2xl leading-none ml-4 mt-0.5"
                >
                  ×
                </button>
              </div>
            </div>

            {/* Code list */}
            <div className="px-6 py-4 space-y-2">
              {promoCodes.map((c) => (
                <div key={c.id} className="flex items-center justify-between border border-[#E5E5E5] px-4 py-3 gap-3">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-sm text-[#0A0A0A] tracking-wider">{c.code}</p>
                    <p className="text-[11px] text-[#737373] mt-0.5">
                      {c.type === 'percentage' ? `${c.value}% off` : `₦${c.value.toLocaleString('en-NG')} off`}
                      {c.minOrderAmount ? ` · min ₦${c.minOrderAmount.toLocaleString('en-NG')}` : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => handleCopyCode(c.code)}
                    className={`text-[9px] font-bold uppercase tracking-widest px-3 py-1.5 border transition-all flex-shrink-0 ${
                      copiedCode === c.code
                        ? 'bg-accent text-white border-accent'
                        : 'border-[#E5E5E5] text-[#0A0A0A] hover:border-accent'
                    }`}
                  >
                    {copiedCode === c.code ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#E5E5E5]">
              <button
                onClick={() => setShowPromoPopup(false)}
                className="w-full bg-black text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors"
              >
                Start Shopping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Store sections (carousels) ────────────────────────────────── */}
      {!loading && (
        <>
          {sectionData.autoFeatured && (
            <SectionCarousel
              title="Featured Products"
              items={sectionData.autoFeatured}
              onViewAll={() => goToShop()}
              slug={slug}
              onAdd={handleAdd}
            />
          )}
          {sectionData.configured.map(({ id, title, type, category, items }) => (
            <SectionCarousel
              key={id}
              title={title}
              items={items}
              onViewAll={() => {
                if (type === 'new_arrivals') goToShop({ sort: 'newest' });
                else if (type === 'category' && category) goToShop({ category });
                else goToShop();
              }}
              // on_sale and best_sellers just go to shop; no special filter URL needed
              slug={slug}
              onAdd={handleAdd}
            />
          ))}
        </>
      )}

      {/* ── Shop CTA ──────────────────────────────────────────────────── */}
      {!loading && products.length > 0 && (
        <section className="bg-[#0A0A0A] mt-10">
          <div className={`${CONTAINER} py-16 sm:py-20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8`}>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40 mb-3">
                {products.length} product{products.length !== 1 ? 's' : ''} available
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tighter text-white leading-none">
                Browse the full<br className="hidden sm:block" /> collection
              </h2>
            </div>
            <Link
              href={`/${slug}/shop`}
              className="group flex items-center gap-3 bg-white text-[#0A0A0A] px-8 py-4 text-[11px] font-bold uppercase tracking-[0.25em] hover:bg-white/90 transition-colors flex-shrink-0"
            >
              Shop All Products
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                className="group-hover:translate-x-1 transition-transform">
                <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
              </svg>
            </Link>
          </div>
        </section>
      )}

      {/* ── Footer ────────────────────────────────────────────────────── */}
      {store && (
        <footer className="border-t border-[#E5E5E5] bg-[#0A0A0A] mt-8 py-12">
          <div className={`${CONTAINER}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  {store.logoUrl ? (
                    <div className="relative w-10 h-10 overflow-hidden border border-white/20">
                      <Image src={store.logoUrl} alt={store.name} fill className="object-cover" />
                    </div>
                  ) : (
                    <p className="text-[13px] font-bold tracking-tighter text-white">{store.name.toUpperCase()}</p>
                  )}
                </div>
                {store.description && (
                  <p className="text-[11px] text-white/40 leading-relaxed mb-5">{store.description}</p>
                )}
                {/* Social links */}
                {store.socialLinks && (
                  <div className="flex items-center gap-3 flex-wrap">
                    {store.socialLinks.instagram && (
                      <a href={store.socialLinks.instagram} target="_blank" rel="noopener noreferrer"
                        className="text-white/40 hover:text-white transition-colors" aria-label="Instagram">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                          <circle cx="12" cy="12" r="4"/>
                          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>
                        </svg>
                      </a>
                    )}
                    {store.socialLinks.tiktok && (
                      <a href={store.socialLinks.tiktok} target="_blank" rel="noopener noreferrer"
                        className="text-white/40 hover:text-white transition-colors" aria-label="TikTok">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.3 6.3 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.78a4.85 4.85 0 01-1.01-.09z"/>
                        </svg>
                      </a>
                    )}
                    {store.socialLinks.facebook && (
                      <a href={store.socialLinks.facebook} target="_blank" rel="noopener noreferrer"
                        className="text-white/40 hover:text-white transition-colors" aria-label="Facebook">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z"/>
                        </svg>
                      </a>
                    )}
                    {store.socialLinks.twitter && (
                      <a href={store.socialLinks.twitter} target="_blank" rel="noopener noreferrer"
                        className="text-white/40 hover:text-white transition-colors" aria-label="Twitter / X">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                      </a>
                    )}
                    {store.socialLinks.youtube && (
                      <a href={store.socialLinks.youtube} target="_blank" rel="noopener noreferrer"
                        className="text-white/40 hover:text-white transition-colors" aria-label="YouTube">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M22.54 6.42a2.78 2.78 0 00-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 00-1.95 1.96A29 29 0 001 12a29 29 0 00.46 5.58A2.78 2.78 0 003.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 001.95-1.95A29 29 0 0023 12a29 29 0 00-.46-5.58zM9.75 15.02V8.98L15.5 12l-5.75 3.02z"/>
                        </svg>
                      </a>
                    )}
                  </div>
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
              <a href="https://kuxtoma.com" target="_blank" rel="noopener noreferrer" className="text-[10px] text-white/25 uppercase tracking-widest hover:text-white/50 transition-colors">Powered by Kuxtoma</a>
            </div>
          </div>
        </footer>
      )}

    </div>
  );
}
