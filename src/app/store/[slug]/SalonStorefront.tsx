'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { getSalonServices, formatCurrency } from '../../../lib/firestore';
import type { SalonService, StoreSection } from '../../../lib/types';
import { useStore, useWishlist } from './layout';

function ServiceHeartButton({ serviceId }: { serviceId: string }) {
  const { isWishlisted, toggle, isPending } = useWishlist();
  const saved = isWishlisted(serviceId);
  const pending = isPending(serviceId);
  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!pending) toggle(serviceId); }}
      disabled={pending}
      aria-label={saved ? 'Remove from saved' : 'Save service'}
      className="absolute top-2 right-2 z-10 w-8 h-8 flex items-center justify-center bg-white/80 backdrop-blur-sm hover:bg-white transition-colors disabled:opacity-50 rounded-full"
    >
      <svg width="14" height="14" viewBox="0 0 24 24"
        fill={saved ? '#0A0A0A' : 'none'} stroke="#0A0A0A" strokeWidth="2">
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
      </svg>
    </button>
  );
}

const CONTAINER = 'max-w-7xl mx-auto px-5 sm:px-8 lg:px-12';

function getSectionServices(services: SalonService[], section: StoreSection): SalonService[] {
  const lim = section.limit ?? 8;
  if (section.type === 'new_services') {
    return [...services].sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)).slice(0, lim);
  }
  if (section.type === 'featured_services') {
    return services.slice(0, lim);
  }
  if (section.type === 'on_sale_services') {
    return services.filter((s) => s.salePrice != null && s.salePrice > 0).slice(0, lim);
  }
  if (section.type === 'category_services') {
    return services.filter((s) => s.category === section.category).slice(0, lim);
  }
  return services.slice(0, lim);
}

function ServiceCard({ service, slug }: { service: SalonService; slug: string }) {
  const thumb = service.imageUrls?.[0] ?? service.imageUrl ?? null;
  return (
    <Link href={`/${slug}/services/${service.id}`} className="group block">
      <div className="relative aspect-[3/4] overflow-hidden bg-[#F5F5F5] mb-3 rounded-lg">
        {thumb ? (
          <Image
            src={thumb}
            alt={service.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
              <circle cx="12" cy="9" r="2.5"/>
            </svg>
          </div>
        )}
        {service.salePrice && (
          <span className="absolute top-2 left-2 bg-red-600 text-white text-[0.625rem] font-medium uppercase tracking-[0.14em] px-2 py-1 rounded-full">Sale</span>
        )}
        <ServiceHeartButton serviceId={service.id} />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-end justify-center pb-4 opacity-0 group-hover:opacity-100">
          <span className="rounded-full bg-white text-[#0A0A0A] px-4 py-2 text-[0.75rem] font-medium">
            Book Now
          </span>
        </div>
      </div>
      <p className="text-sm font-medium text-[#0A0A0A] mb-1 truncate">{service.name}</p>
      {service.category && (
        <p className="text-[0.6875rem] text-[#737373] mb-0.5 uppercase tracking-wide">{service.category}</p>
      )}
      {service.salePrice ? (
        <p className="text-[0.75rem]">
          <span className="font-medium text-red-600 tnum">{formatCurrency(service.salePrice)}</span>
          <span className="text-[#737373] line-through ml-1.5 tnum">{formatCurrency(service.price)}</span>
        </p>
      ) : (
        <p className="text-[0.75rem] text-[#737373] tnum">{formatCurrency(service.price)}</p>
      )}
      <p className="text-[0.6875rem] text-[#737373] mt-0.5">{service.durationMinutes} min</p>
    </Link>
  );
}

export default function SalonStorefront() {
  const params = useParams();
  const slug = params.slug as string;
  const { store } = useStore();

  const [services, setServices] = useState<SalonService[]>([]);
  const [loading, setLoading] = useState(true);
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!store) return;
    getSalonServices(store.id)
      .then((s) => {
        setServices(s.filter((sv) => sv.isActive !== false));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [store]);

  const slides = services.filter((s) => {
    const img = s.imageUrls?.[0] ?? s.imageUrl;
    return !!img;
  });

  const goTo = useCallback((idx: number) => {
    if (animating || slides.length <= 1) return;
    setAnimating(true);
    setCurrent(idx);
    setTimeout(() => setAnimating(false), 700);
  }, [animating, slides.length]);

  const next = useCallback(() => goTo((current + 1) % slides.length), [current, goTo, slides.length]);
  const prev = useCallback(() => goTo((current - 1 + slides.length) % slides.length), [current, goTo, slides.length]);

  useEffect(() => {
    if (slides.length <= 1) return;
    timerRef.current = setTimeout(next, 5000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [current, next, slides.length]);

  const annColor = store?.announcementColor ?? 'black';
  const annBg =
    annColor === 'red'   ? 'bg-red-600 text-white' :
    annColor === 'green' ? 'bg-green-600 text-white' :
    annColor === 'amber' ? 'bg-amber-500 text-black' :
    annColor === 'blue'  ? 'bg-blue-600 text-white' :
    'bg-[#0A0A0A] text-white';

  const serviceGrid = (items: SalonService[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
      {items.map((service) => (
        <ServiceCard key={service.id} service={service} slug={slug} />
      ))}
    </div>
  );

  return (
    <div className="bg-white min-h-screen">

      {store?.announcementText && (
        <div className={`${annBg} py-2.5 px-4 text-center text-[12px] font-medium tracking-wide`}>
          {store.announcementText}
        </div>
      )}

      {/* ── Hero slider / static hero ─────────────────────────────────── */}
      <section className="relative w-full overflow-hidden bg-[#0A0A0A]" style={{ height: 'min(65vh, 560px)' }}>
        {slides.length > 0 ? (
          slides.map((service, i) => {
            const img = service.imageUrls?.[0] ?? service.imageUrl ?? '';
            return (
              <div
                key={service.id}
                className="absolute inset-0 transition-opacity duration-700"
                style={{ opacity: i === current ? 1 : 0, zIndex: i === current ? 1 : 0 }}
              >
                <Link
                  href={`/${slug}/services/${service.id}`}
                  className="absolute inset-0 w-full h-full block"
                  aria-label={`View ${service.name}`}
                >
                  <Image
                    src={img}
                    alt={service.name}
                    fill
                    sizes="100vw"
                    className="object-cover"
                    priority={i === 0}
                  />
                </Link>
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/30 pointer-events-none" />
              </div>
            );
          })
        ) : (
          <div className="absolute inset-0 bg-[#0A0A0A]" />
        )}

        <div className="absolute top-6 left-6 sm:top-8 sm:left-10 z-10">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-white/75">{store?.name}</p>
        </div>

        {slides.length > 1 && (
          <div className="absolute top-6 right-6 sm:top-8 sm:right-10 z-10">
            <p className="text-[0.6875rem] font-medium text-white/70 tabular-nums tracking-[0.14em]">
              {String(current + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            </p>
          </div>
        )}

        <div className="absolute bottom-0 inset-x-0 z-10 px-6 sm:px-10 pb-10 sm:pb-12">
          <div className="flex items-end justify-between gap-6 max-w-7xl mx-auto">
            <div>
              {slides.length > 0 ? (
                <>
                  <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-white/70 mb-2">Professional Services</p>
                  <h2 className="text-2xl sm:text-4xl font-medium text-white leading-tight mb-2 max-w-lg tracking-tight">
                    {slides[current]?.name}
                  </h2>
                  <p className="text-base sm:text-xl font-medium text-white/80">
                    From {formatCurrency(slides[current]?.price ?? 0)}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-white/70 mb-4">Professional Services</p>
                  <h1 className="text-4xl sm:text-6xl font-medium tracking-tight text-white leading-none mb-4 max-w-2xl">
                    Look your best,<br />feel your best
                  </h1>
                </>
              )}
              <Link
                href={`/${slug}/services`}
                className="rounded-full inline-flex items-center gap-2 mt-5 bg-white text-[#0A0A0A] px-6 py-3 text-[0.75rem] font-medium hover:bg-white/90 transition-colors"
              >
                Browse Services
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                </svg>
              </Link>
            </div>

            {slides.length > 1 && (
              <div className="flex flex-col items-center gap-1.5 pb-1 flex-shrink-0">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => goTo(i)}
                    aria-label={`Go to slide ${i + 1}`}
                    className="w-[3px] rounded-full transition-all duration-300"
                    style={{
                      height: i === current ? '24px' : '8px',
                      background: i === current ? 'white' : 'rgba(255,255,255,0.3)',
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {slides.length > 1 && (
          <>
            <button onClick={prev} aria-label="Previous"
              className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-black/60 backdrop-blur-sm border border-white/20 text-white transition-all rounded-full">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
            </button>
            <button onClick={next} aria-label="Next"
              className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 flex items-center justify-center bg-black/30 hover:bg-black/60 backdrop-blur-sm border border-white/20 text-white transition-all rounded-full">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </>
        )}

        {loading && <div className="absolute inset-0 bg-[#111] animate-pulse" />}
      </section>

      {/* ── Services grid ─────────────────────────────────────────────── */}
      <section id="services" className={`${CONTAINER} py-16 sm:py-20`}>
        <div className="flex items-baseline justify-between mb-10">
          <div>
            <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Menu</p>
            <h2 className="text-2xl font-medium tracking-tight text-[#0A0A0A]">Our Services</h2>
          </div>
          {!loading && services.length > 0 && (
            <p className="text-[0.75rem] text-[#737373]">{services.length} service{services.length !== 1 ? 's' : ''}</p>
          )}
        </div>

        {loading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="bg-[#F0F0F0] aspect-[3/4] mb-3 rounded-lg" />
                <div className="h-4 bg-[#F0F0F0] rounded mb-2 w-3/4" />
                <div className="h-3 bg-[#F0F0F0] rounded w-1/2" />
              </div>
            ))}
          </div>
        )}

        {!loading && services.length === 0 && (
          <div className="py-24 text-center border border-[#E5E5E5] rounded-lg">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1" className="mx-auto mb-4">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
              <circle cx="12" cy="9" r="2.5"/>
            </svg>
            <p className="text-[0.75rem] uppercase tracking-[0.14em] text-[#737373] mb-2">No services available yet</p>
            <p className="text-sm text-[#737373] mb-6">We&apos;re setting up. Check back soon or contact us.</p>
            {store?.contactEmail && (
              <a href={`mailto:${store.contactEmail}`}
                className="rounded-full inline-flex items-center gap-2 bg-[#0A0A0A] text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-[#1A1A1A] transition-colors">
                Contact Us
              </a>
            )}
          </div>
        )}

        {!loading && services.length > 0 && (() => {
          const configured = (store?.sections ?? []).filter((s) =>
            s.type === 'featured_services' || s.type === 'new_services' ||
            s.type === 'on_sale_services' || s.type === 'category_services'
          );

          if (configured.length > 0) {
            return (
              <div className="space-y-14">
                {configured.map((section) => {
                  const items = getSectionServices(services, section);
                  return (
                    <div key={section.id}>
                      <div className="flex items-baseline justify-between mb-6">
                        <h3 className="text-[13px] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">{section.title}</h3>
                        <Link href={`/${slug}/services`}
                          className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors">
                          View all
                        </Link>
                      </div>
                      {serviceGrid(items)}
                    </div>
                  );
                })}
              </div>
            );
          }

          return (
            <div>
              {serviceGrid(services.slice(0, 8))}
              {services.length > 8 && (
                <div className="text-center mt-10">
                  <Link href={`/${slug}/services`}
                    className="rounded-full inline-flex items-center gap-2 border border-[#0A0A0A] text-[#0A0A0A] px-8 py-3 text-[0.75rem] font-medium hover:bg-[#0A0A0A] hover:text-white transition-colors">
                    Browse all {services.length} services
                  </Link>
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* ── Browse all CTA strip ──────────────────────────────────────── */}
      {!loading && services.length > 0 && (
        <div className={`${CONTAINER} py-8`}>
          <Link href={`/${slug}/services`}
            className="flex items-center justify-between w-full border border-[#E5E5E5] px-6 sm:px-8 py-5 hover:border-[#0A0A0A] group transition-colors rounded-lg">
            <div>
              <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-0.5">Full Menu</p>
              <p className="text-sm font-medium text-[#0A0A0A]">
                Browse all {services.length} service{services.length !== 1 ? 's' : ''}
              </p>
            </div>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              className="text-[#737373] group-hover:text-[#0A0A0A] group-hover:translate-x-1 transition-all">
              <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
            </svg>
          </Link>
        </div>
      )}

      {/* ── Contact CTA (dark) ────────────────────────────────────────── */}
      {!loading && (
        <section className="bg-[#0A0A0A] py-14 sm:py-16">
          <div className={CONTAINER}>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-8 text-center sm:text-left">
              <div>
                <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-white/70 mb-2">Custom Requests</p>
                <h2 className="text-2xl font-medium tracking-tight text-white mb-2">
                  Don&apos;t see your service?
                </h2>
                <p className="text-sm text-white/75 max-w-md">
                  Contact us directly and we&apos;ll do our best to accommodate your needs.
                </p>
              </div>
              {store?.contactEmail && (
                <a href={`mailto:${store.contactEmail}`}
                  className="rounded-full flex-shrink-0 inline-flex items-center gap-2 bg-white text-[#0A0A0A] px-8 py-4 text-[0.75rem] font-medium hover:bg-white/90 transition-colors">
                  Contact Us
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                  </svg>
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── How it works ──────────────────────────────────────────────── */}
      <section className="bg-[#F5F5F5] py-16 sm:py-20">
        <div className={CONTAINER}>
          <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-2 text-center">Process</p>
          <h2 className="text-2xl font-medium tracking-tight text-[#0A0A0A] text-center mb-12">How it works</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 max-w-3xl mx-auto">
            {[
              { n: '01', title: 'Choose a service', desc: 'Browse our menu and pick the service that suits you.' },
              { n: '02', title: 'Pick a date & time', desc: 'Select an available slot that works for your schedule.' },
              { n: '03', title: 'Show up & relax', desc: 'Arrive at your appointment and let us take care of you.' },
            ].map(({ n, title, desc }) => (
              <div key={n}>
                <p className="text-[40px] font-medium text-[#E5E5E5] leading-none mb-3 tracking-tight">{n}</p>
                <p className="text-[13px] font-medium text-[#0A0A0A] mb-2">{title}</p>
                <p className="text-[12px] text-[#737373] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────────── */}
      {store && (
        <footer className="border-t border-[#E5E5E5] bg-[#0A0A0A] mt-0 py-12">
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
                          <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                          <circle cx="12" cy="12" r="4"/>
                          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>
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
                        className="text-white/70 hover:text-white transition-colors" aria-label="Twitter / X">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                      </a>
                    )}
                    {store.socialLinks.youtube && (
                      <a href={store.socialLinks.youtube} target="_blank" rel="noopener noreferrer"
                        className="text-white/70 hover:text-white transition-colors" aria-label="YouTube">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M22.54 6.42a2.78 2.78 0 00-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 00-1.95 1.96A29 29 0 001 12a29 29 0 00.46 5.58A2.78 2.78 0 003.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 001.95-1.95A29 29 0 0023 12a29 29 0 00-.46-5.58z"/>
                          <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="white"/>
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
