'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getProductsForStore, getActiveDiscountCodes, formatCurrency } from '../../../lib/firestore';
import type { DiscountCode, Product, StoreSection } from '../../../lib/types';
import ProductCard from './ProductCard';
import SalonStorefront from './SalonStorefront';
import { useStore, useCart, useCategories } from './layout';
import Image from 'next/image';
import FashionStorefront from './FashionStorefront';
import RestaurantStorefront from './RestaurantStorefront';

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
    if (!pool.length) pool = shuffleArray(products);
  } else {
    pool = products.filter((p) => p.category === section.category);
  }
  const limit = section.limit ?? 8;
  if (section.type === 'new_arrivals' || section.type === 'best_sellers') return pool.slice(0, limit);
  return shuffleArray(pool).slice(0, limit);
}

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
  }, []);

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

  useEffect(() => {
    if (slides.length <= 1) return;
    timerRef.current = setTimeout(next, 4500);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [current, next, slides.length]);

  if (slides.length === 0) return null;

  const slide = slides[current];

  return (
    <div className="relative w-full overflow-hidden bg-black" style={{ height: 'min(60vh, 520px)' }}>
      {slides.map((p, i) => (
        <div key={p.id} className="absolute inset-0 transition-opacity duration-700"
          style={{ opacity: i === current ? 1 : 0, zIndex: i === current ? 1 : 0 }}>
          <button className="absolute inset-0 w-full h-full cursor-pointer"
            onClick={() => router.push(`/${slug}/product/${p.id}`)} aria-label={`View ${p.name}`}>
            <Image src={p.imageUrls[0]} alt={p.name} fill className="object-cover" priority={i === 0} />
          </button>
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10 pointer-events-none" />
        </div>
      ))}

      <div className="absolute top-6 left-6 sm:top-8 sm:left-10 z-10">
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-white/60 mb-1">{storeName}</p>
      </div>

      <div className="absolute top-6 right-6 sm:top-8 sm:right-10 z-10">
        <p className="text-[0.6875rem] font-medium text-white/75 tabular-nums tracking-[0.14em]">
          {String(current + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
        </p>
      </div>

      <div className="absolute bottom-0 inset-x-0 z-10 px-6 sm:px-10 pb-10 sm:pb-14">
        <div className="flex items-end justify-between gap-4 max-w-7xl mx-auto">
          <div>
            {slide.category && (
              <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-white/75 mb-2">{slide.category}</p>
            )}
            <h2 className="text-2xl sm:text-4xl font-medium text-white leading-tight mb-2 max-w-lg">{slide.name}</h2>
            {slide.salePrice !== undefined ? (
              <div className="flex items-baseline gap-3">
                <p className="text-lg sm:text-2xl font-medium text-white tnum">{formatCurrency(slide.salePrice)}</p>
                <p className="text-sm sm:text-base text-white/75 line-through tnum">{formatCurrency(slide.price)}</p>
              </div>
            ) : (
              <p className="text-lg sm:text-2xl font-medium text-white/90 tnum">{formatCurrency(slide.price)}</p>
            )}
            <button
              onClick={() => router.push(`/${slug}/product/${slide.id}`)}
              className="rounded-full mt-4 inline-flex items-center gap-2 bg-white text-[#0A0A0A] px-5 py-2.5 text-[0.75rem] font-medium hover:bg-white/90 transition-colors"
            >
              View Product
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
              </svg>
            </button>
          </div>

          <div className="flex flex-col items-center gap-1.5 pb-1">
            {slides.map((_, i) => (
              <button key={i} onClick={() => goTo(i)} aria-label={`Go to slide ${i + 1}`}
                className="w-[3px] rounded-full transition-all duration-300"
                style={{ height: i === current ? '24px' : '8px', background: i === current ? 'white' : 'rgba(255,255,255,0.35)' }}
              />
            ))}
          </div>
        </div>
      </div>

      {slides.length > 1 && (
        <>
          <button onClick={prev} aria-label="Previous slide"
            className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-black/60 backdrop-blur-sm border border-white/20 text-white transition-all rounded-full">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button onClick={next} aria-label="Next slide"
            className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-black/60 backdrop-blur-sm border border-white/20 text-white transition-all rounded-full">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        </>
      )}
    </div>
  );
}

// ─── Section Grid ─────────────────────────────────────────────────────────────
function SectionGrid({ title, items, onViewAll, slug, onAdd }: {
  title: string;
  items: Product[];
  onViewAll: () => void;
  slug: string;
  onAdd: (p: Product) => void;
}) {
  return (
    <div className={`${CONTAINER} pt-12 pb-2`}>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-[#0A0A0A]">{title}</h2>
        <button
          onClick={onViewAll}
          className="flex items-center gap-1.5 text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors"
        >
          View All
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
          </svg>
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} onAdd={() => onAdd(p)} href={`/${slug}/product/${p.id}`} />
        ))}
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function StorefrontPage() {
  const params  = useParams();
  const slug    = params.slug as string;
  const { store } = useStore();
  const { addItem } = useCart();
  const { setCategories } = useCategories();
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading]   = useState(true);
  const [promoCodes, setPromoCodes] = useState<DiscountCode[]>([]);
  const [showPromoPopup, setShowPromoPopup] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (!store) return;
    getProductsForStore(store.id).then((p) => {
      const active = p.filter((pr) => pr.isActive);
      setProducts(active);
      // Populate category nav
      const cats = Array.from(new Set(active.map((pr) => pr.category).filter(Boolean))) as string[];
      setCategories(cats);
      setLoading(false);
    });
    getActiveDiscountCodes(store.id).then(setPromoCodes).catch(() => {});
  }, [store, setCategories]);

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
  }, [products, store?.sections]);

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
  if (store?.storeType === 'restaurant') return <RestaurantStorefront />;

  return (
    <div className="bg-white min-h-screen">

      {/* ── Announcement bar ──────────────────────────────────────────────────── */}
      {store?.announcementText && (
        <div className={`${annBg} py-2.5 px-4 text-center text-[12px] font-medium tracking-wide`}>
          {store.announcementText}
        </div>
      )}

      {/* ── Hero Slider ───────────────────────────────────────────────────────── */}
      {!loading && products.length > 0 && store && (
        <HeroSlider products={products} storeName={store.name} slug={slug} />
      )}
      {loading && (
        <div className="w-full bg-[#F0F0F0] animate-pulse rounded-lg" style={{ height: 'min(60vh, 520px)' }} />
      )}

      {/* ── Promo image banners ───────────────────────────────────────────────── */}
      {(rectBanners.length > 0 || sqBanners.length > 0) && (
        <div className={`${CONTAINER} pt-6`}>
          <div className="space-y-4">
            {rectBanners.length > 0 && (
              <div className="space-y-3">
                {rectBanners.map((b) => {
                  const img = (
                    <div className="relative w-full overflow-hidden" style={{ aspectRatio: '4/1' }}>
                      <Image src={b.url} alt="" fill className="object-cover" />
                    </div>
                  );
                  return b.link
                    ? <a key={b.id} href={b.link} className="block hover:opacity-95 transition-opacity">{img}</a>
                    : <div key={b.id}>{img}</div>;
                })}
              </div>
            )}
            {sqBanners.length > 0 && (
              <div className={`grid gap-3 ${
                sqBanners.length === 1 ? 'grid-cols-1 max-w-xs' :
                sqBanners.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'
              }`}>
                {sqBanners.map((b) => {
                  const img = (
                    <div className="relative aspect-square overflow-hidden rounded-lg">
                      <Image src={b.url} alt="" fill className="object-cover" />
                    </div>
                  );
                  return b.link
                    ? <a key={b.id} href={b.link} className="block hover:opacity-90 transition-opacity">{img}</a>
                    : <div key={b.id}>{img}</div>;
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Discount code banner ─────────────────────────────────────────────── */}
      {promoCodes.length > 0 && (
        <div className="bg-[#0A0A0A] mt-6">
          <div className={`${CONTAINER} py-3`}>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-white/70 flex-shrink-0">Use a code at checkout</p>
              <div className="flex flex-wrap gap-2">
                {promoCodes.map((c) => (
                  <div key={c.id} className="flex items-center gap-2 border border-white/10 bg-white/5 px-3 py-1.5 rounded-lg">
                    <span className="font-mono font-medium text-[12px] text-white tracking-wider">{c.code}</span>
                    <span className="text-white/65 text-[0.6875rem]">·</span>
                    <span className="text-[0.75rem] text-white/60">
                      {c.type === 'percentage' ? `${c.value}% off` : `₦${c.value.toLocaleString('en-NG')} off`}
                      {c.minOrderAmount ? ` orders above ₦${c.minOrderAmount.toLocaleString('en-NG')}` : ''}
                    </span>
                    <button
                      onClick={() => handleCopyCode(c.code)}
                      className={`rounded-full ml-1 text-[0.75rem] font-medium px-2 py-0.5 border transition-all flex-shrink-0 ${
                        copiedCode === c.code
                          ? 'bg-white text-black border-white'
                          : 'border-white/20 text-white/75 hover:border-white/60 hover:text-white'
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

      {/* ── Product section grids ─────────────────────────────────────────────── */}
      {!loading && (
        <>
          {sectionData.autoFeatured && (
            <SectionGrid
              title="Featured Products"
              items={sectionData.autoFeatured}
              onViewAll={() => goToShop()}
              slug={slug}
              onAdd={handleAdd}
            />
          )}
          {sectionData.configured.map(({ id, title, type, category, items }) => (
            <SectionGrid
              key={id}
              title={title}
              items={items}
              onViewAll={() => {
                if (type === 'new_arrivals') goToShop({ sort: 'newest' });
                else if (type === 'category' && category) goToShop({ category });
                else goToShop();
              }}
              slug={slug}
              onAdd={handleAdd}
            />
          ))}
        </>
      )}

      {/* Skeleton grids while loading */}
      {loading && (
        <div className={`${CONTAINER} pt-12`}>
          <div className="h-7 w-48 bg-[#F0F0F0] animate-pulse mb-6 rounded-lg" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-[#F0F0F0] animate-pulse rounded-lg" style={{ aspectRatio: '3/4' }} />
            ))}
          </div>
        </div>
      )}

      {/* ── Shop all CTA ─────────────────────────────────────────────────────── */}
      {!loading && products.length > 0 && (
        <section className="bg-[#0A0A0A] mt-14">
          <div className={`${CONTAINER} py-16 sm:py-20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8`}>
            <div>
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-white/70 mb-3">
                {products.length} product{products.length !== 1 ? 's' : ''} available
              </p>
              <h2 className="text-3xl sm:text-4xl font-medium tracking-tight text-white leading-none">
                Browse the full<br className="hidden sm:block" /> collection
              </h2>
            </div>
            <Link
              href={`/${slug}/shop`}
              className="rounded-full group flex items-center gap-3 bg-white text-[#0A0A0A] px-8 py-4 text-[0.75rem] font-medium hover:bg-white/90 transition-colors flex-shrink-0"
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

      {/* ── Promo code popup ─────────────────────────────────────────────────── */}
      {showPromoPopup && promoCodes.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowPromoPopup(false)} />
          <div className="relative bg-white w-full max-w-sm border border-[#E5E5E5] shadow-xl rounded-lg">
            <div className="px-6 pt-6 pb-4 border-b border-[#E5E5E5]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Exclusive Offers</p>
                  <h3 className="text-xl font-medium tracking-tight text-[#0A0A0A]">Promo Codes</h3>
                  <p className="text-[0.75rem] text-[#737373] mt-1 leading-relaxed">Copy a code and paste it at checkout to save.</p>
                </div>
                <button onClick={() => setShowPromoPopup(false)} aria-label="Close promo codes"
                  className="text-[#737373] hover:text-[#0A0A0A] transition-colors text-2xl leading-none ml-4 mt-0.5">×</button>
              </div>
            </div>
            <div className="px-6 py-4 space-y-2">
              {promoCodes.map((c) => (
                <div key={c.id} className="flex items-center justify-between border border-[#E5E5E5] px-4 py-3 gap-3 rounded-lg">
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-sm text-[#0A0A0A] tracking-wider">{c.code}</p>
                    <p className="text-[0.75rem] text-[#737373] mt-0.5">
                      {c.type === 'percentage' ? `${c.value}% off` : `₦${c.value.toLocaleString('en-NG')} off`}
                      {c.minOrderAmount ? ` · min ₦${c.minOrderAmount.toLocaleString('en-NG')}` : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => handleCopyCode(c.code)}
                    className={`rounded-full text-[0.75rem] font-medium px-3 py-1.5 border transition-all flex-shrink-0 ${
                      copiedCode === c.code ? 'bg-accent text-white border-accent' : 'border-[#E5E5E5] text-[#0A0A0A] hover:border-accent'
                    }`}
                  >
                    {copiedCode === c.code ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              ))}
            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5]">
              <button onClick={() => setShowPromoPopup(false)} aria-label="Close promo codes"
                className="w-full bg-black text-white py-3 text-[0.6875rem] font-medium uppercase tracking-[0.14em] hover:bg-black/80 transition-colors rounded-full">
                Start Shopping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Footer ───────────────────────────────────────────────────────────── */}
      {store && (
        <footer className="border-t border-[#E5E5E5] bg-[#0A0A0A] mt-8 py-12">
          <div className={CONTAINER}>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  {store.logoUrl ? (
                    <div className="relative w-10 h-10 overflow-hidden border border-white/20 rounded-lg">
                      <Image src={store.logoUrl} alt={store.name} fill className="object-cover" />
                    </div>
                  ) : (
                    <p className="text-[13px] font-medium tracking-tight text-white">{store.name.toUpperCase()}</p>
                  )}
                </div>
                {store.description && (
                  <p className="text-[0.75rem] text-white/70 leading-relaxed mb-5">{store.description}</p>
                )}
                {store.socialLinks && (
                  <div className="flex items-center gap-3 flex-wrap">
                    {store.socialLinks.instagram && (
                      <a href={store.socialLinks.instagram} target="_blank" rel="noopener noreferrer"
                        className="text-white/70 hover:text-white transition-colors" aria-label="Instagram">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>
                        </svg>
                      </a>
                    )}
                    {store.socialLinks.tiktok && (
                      <a href={store.socialLinks.tiktok} target="_blank" rel="noopener noreferrer"
                        className="text-white/70 hover:text-white transition-colors" aria-label="TikTok">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.3 6.3 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.78a4.85 4.85 0 01-1.01-.09z"/>
                        </svg>
                      </a>
                    )}
                    {store.socialLinks.facebook && (
                      <a href={store.socialLinks.facebook} target="_blank" rel="noopener noreferrer"
                        className="text-white/70 hover:text-white transition-colors" aria-label="Facebook">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z"/>
                        </svg>
                      </a>
                    )}
                    {store.socialLinks.twitter && (
                      <a href={store.socialLinks.twitter} target="_blank" rel="noopener noreferrer"
                        className="text-white/70 hover:text-white transition-colors" aria-label="X / Twitter">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                      </a>
                    )}
                    {store.socialLinks.youtube && (
                      <a href={store.socialLinks.youtube} target="_blank" rel="noopener noreferrer"
                        className="text-white/70 hover:text-white transition-colors" aria-label="YouTube">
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
                  <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-white/65 mb-4">Contact</p>
                  {store.contactEmail && <p className="text-sm text-white/70 mb-1">{store.contactEmail}</p>}
                  {store.contactPhone && <p className="text-sm text-white/70">{store.contactPhone}</p>}
                </div>
              )}
              {store.address && (
                <div>
                  <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-white/65 mb-4">Location</p>
                  <p className="text-sm text-white/70">{store.address}</p>
                </div>
              )}
            </div>
            <div className="border-t border-white/10 mt-8 pt-6">
              <a href="https://kuxtoma.com" target="_blank" rel="noopener noreferrer"
                className="text-[0.6875rem] text-white/60 uppercase tracking-[0.14em] hover:text-white/75 transition-colors">
                Powered by Kuxtoma
              </a>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
