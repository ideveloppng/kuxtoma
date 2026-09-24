'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { getSalonServices, getSalonCategories, formatCurrency } from '../../../../lib/firestore';
import type { SalonService, SalonCategory } from '../../../../lib/types';
import { useStore, useWishlist } from '../layout';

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

type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'duration';
const SORT_LABELS: Record<SortKey, string> = {
  newest:       'Newest',
  'price-asc':  'Price: low to high',
  'price-desc': 'Price: high to low',
  duration:     'Duration',
};

function sortServices(arr: SalonService[], s: SortKey) {
  return [...arr].sort((a, b) => {
    if (s === 'price-asc')  return (a.salePrice ?? a.price) - (b.salePrice ?? b.price);
    if (s === 'price-desc') return (b.salePrice ?? b.price) - (a.salePrice ?? a.price);
    if (s === 'duration')   return a.durationMinutes - b.durationMinutes;
    return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
  });
}

export default function AllServicesPage() {
  const params = useParams();
  const slug = params.slug as string;
  const { store } = useStore();

  const [services, setServices] = useState<SalonService[]>([]);
  const [categories, setCategories] = useState<SalonCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [sort, setSort] = useState<SortKey>('newest');
  const [onSaleOnly, setOnSaleOnly] = useState(false);

  useEffect(() => {
    if (!store) return;
    Promise.all([getSalonServices(store.id), getSalonCategories(store.id)]).then(([s, c]) => {
      setServices(s.filter((x) => x.isActive !== false));
      setCategories(c);
      setLoading(false);
    });
  }, [store]);

  const filtered = sortServices(
    services.filter((s) => {
      if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (activeCategory && s.category !== activeCategory) return false;
      if (onSaleOnly && !(s.salePrice && s.salePrice > 0)) return false;
      return true;
    }),
    sort
  );

  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-[#E5E5E5]">
        <div className={`${CONTAINER} py-10`}>
          <div className="flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-4">
            <Link href={`/${slug}`} className="hover:text-[#0A0A0A] transition-colors">Home</Link>
            <span>/</span>
            <span className="text-[#0A0A0A]">All Services</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#0A0A0A]">All Services</h1>
          {!loading && (
            <p className="text-[0.75rem] text-[#737373] mt-2">{services.length} service{services.length !== 1 ? 's' : ''} available</p>
          )}
        </div>
      </div>

      <div className={`${CONTAINER} py-10`}>
        <div className="flex flex-col sm:flex-row gap-3 mb-8">
          <div className="relative flex-1 max-w-sm">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-[#737373]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              type="text"
              placeholder="Search services…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border border-[#E5E5E5] pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-black rounded-full"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black rounded-lg"
          >
            {Object.entries(SORT_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>

        {(categories.length > 0 || services.some((s) => s.salePrice && s.salePrice > 0)) && (
          <div className="flex flex-wrap gap-2 mb-8">
            <button
              onClick={() => { setActiveCategory(''); setOnSaleOnly(false); }}
              className={`rounded-full px-3 py-1.5 text-[0.75rem] font-medium border transition-colors ${
                !activeCategory && !onSaleOnly ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'border-[#E5E5E5] text-[#737373] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
              }`}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => { setActiveCategory(c.name); setOnSaleOnly(false); }}
                className={`rounded-full px-3 py-1.5 text-[0.75rem] font-medium border transition-colors ${
                  activeCategory === c.name ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'border-[#E5E5E5] text-[#737373] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                }`}
              >
                {c.name}
              </button>
            ))}
            {services.some((s) => s.salePrice && s.salePrice > 0) && (
              <button
                onClick={() => { setOnSaleOnly(!onSaleOnly); setActiveCategory(''); }}
                className={`rounded-full px-3 py-1.5 text-[0.75rem] font-medium border transition-colors ${
                  onSaleOnly ? 'bg-red-600 text-white border-red-600' : 'border-[#E5E5E5] text-[#737373] hover:border-red-600 hover:text-red-600'
                }`}
              >
                On Sale
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[3/4] bg-[#F5F5F5] mb-3 rounded-lg" />
                <div className="h-3 bg-[#F5F5F5] mb-2 w-3/4 rounded-lg" />
                <div className="h-3 bg-[#F5F5F5] w-1/2 rounded-lg" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-sm font-medium text-[#0A0A0A] mb-2">No services found</p>
            <p className="text-xs text-[#737373]">Try a different search or filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {filtered.map((service) => {
              const thumb = service.imageUrls?.[0] ?? service.imageUrl ?? null;
              return (
                <Link key={service.id} href={`/${slug}/services/${service.id}`} className="group block">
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
                    {service.salePrice && service.salePrice > 0 && (
                      <span className="absolute top-2 left-2 bg-red-600 text-white text-[0.625rem] font-medium uppercase tracking-[0.14em] px-2 py-1 rounded-full">Sale</span>
                    )}
                    <ServiceHeartButton serviceId={service.id} />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-end justify-center pb-4 opacity-0 group-hover:opacity-100">
                      <span className="rounded-full bg-white text-[#0A0A0A] px-4 py-2 text-[0.75rem] font-medium">Book Now</span>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-[#0A0A0A] mb-1 truncate">{service.name}</p>
                  {service.category && (
                    <p className="text-[0.6875rem] text-[#737373] mb-0.5 uppercase tracking-wide">{service.category}</p>
                  )}
                  {service.salePrice && service.salePrice > 0 ? (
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
            })}
          </div>
        )}
      </div>
    </div>
  );
}
