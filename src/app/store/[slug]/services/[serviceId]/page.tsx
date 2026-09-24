'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { getSalonServiceById, getSalonServices, getSalonAvailability, formatCurrency } from '../../../../../lib/firestore';
import type { SalonService, SalonAvailability } from '../../../../../lib/types';
import { useStore, useWishlist } from '../../layout';

const DAY_NAMES: (keyof Omit<SalonAvailability, 'storeId' | 'slotIntervalMinutes' | 'bufferMinutes' | 'depositPercent' | 'maxAdvanceBookingDays' | 'updatedAt'>)[] = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
];
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatTime(t: string) {
  const [h, m] = t.split(':').map(Number);
  const ampm = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')}${ampm}`;
}

export default function ServiceDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const serviceId = params.serviceId as string;
  const { store } = useStore();
  const { isWishlisted, toggle, isPending } = useWishlist();
  const saved = isWishlisted(serviceId);
  const pending = isPending(serviceId);

  const [service, setService] = useState<SalonService | null>(null);
  const [availability, setAvailability] = useState<SalonAvailability | null>(null);
  const [related, setRelated] = useState<SalonService[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);

  useEffect(() => {
    if (!store) return;
    Promise.all([
      getSalonServiceById(store.id, serviceId),
      getSalonAvailability(store.id),
      getSalonServices(store.id),
    ]).then(([s, av, allServices]) => {
      setService(s);
      setAvailability(av);
      if (s) {
        setRelated(
          allServices
            .filter((sv) => sv.isActive !== false && sv.id !== s.id && sv.category === s.category)
            .slice(0, 4)
        );
      }
      setLoading(false);
    });
  }, [store, serviceId]);

  const openDays = availability
    ? DAY_NAMES.map((d, i) => {
        const day = availability[d as keyof SalonAvailability] as { open: boolean; from: string; to: string } | undefined;
        return day?.open ? DAY_LABELS[i] : null;
      }).filter(Boolean)
    : [];

  const hoursLabel = availability
    ? (() => {
        const openDayEntries = DAY_NAMES
          .map((d) => availability[d as keyof SalonAvailability] as { open: boolean; from: string; to: string } | undefined)
          .filter((d) => d?.open);
        if (!openDayEntries.length) return null;
        const first = openDayEntries[0]!;
        return `${formatTime(first.from)} to ${formatTime(first.to)}`;
      })()
    : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 animate-pulse">
            <div className="aspect-[3/4] bg-[#F0F0F0] rounded-lg" />
            <div className="space-y-4 pt-4">
              <div className="h-8 bg-[#F0F0F0] w-2/3 rounded" />
              <div className="h-5 bg-[#F0F0F0] w-1/3 rounded" />
              <div className="h-4 bg-[#F0F0F0] w-full rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-[0.75rem] uppercase tracking-[0.14em] text-[#737373] mb-4">Service not found</p>
          <Link href={`/${slug}/services`} className="link-draw text-sm font-medium text-[#0A0A0A]">
            Back to services
          </Link>
        </div>
      </div>
    );
  }

  const images = service.imageUrls?.length ? service.imageUrls : (service.imageUrl ? [service.imageUrl] : []);

  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-[#E5E5E5]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 h-11 flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">
          <Link href={`/${slug}`} className="hover:text-[#0A0A0A] transition-colors">Home</Link>
          <span>/</span>
          <Link href={`/${slug}/services`} className="hover:text-[#0A0A0A] transition-colors">Services</Link>
          <span>/</span>
          <span className="text-[#0A0A0A] truncate max-w-[180px]">{service.name}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">

          {/* ── Image Gallery ─────────────────────────────────────────── */}
          <div className="space-y-3">
            <div className="relative aspect-[3/4] overflow-hidden bg-[#F5F5F5] rounded-lg">
              {images[activeImg] ? (
                <Image
                  src={images[activeImg]}
                  alt={service.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                  priority
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
                    <circle cx="12" cy="9" r="2.5"/>
                  </svg>
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {images.map((url, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`flex-none relative w-16 h-20 overflow-hidden border-2 transition-colors ${
                      i === activeImg ? 'border-[#0A0A0A]' : 'border-transparent'
                    }`}
                  >
                    <Image src={url} alt={`${service.name} ${i + 1}`} fill className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Service Info ──────────────────────────────────────────── */}
          <div className="lg:py-2">
            <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-3">
              {service.category || 'Service'}
            </p>
            <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#0A0A0A] leading-tight mb-4">
              {service.name}
            </h1>

            <div className="flex items-baseline gap-3 mb-6">
              {service.salePrice && service.salePrice > 0 ? (
                <>
                  <p className="text-2xl font-medium text-red-600 tnum">{formatCurrency(service.salePrice)}</p>
                  <p className="text-lg text-[#737373] line-through tnum">{formatCurrency(service.price)}</p>
                </>
              ) : (
                <p className="text-2xl font-medium text-[#0A0A0A] tnum">{formatCurrency(service.price)}</p>
              )}
            </div>

            {service.description && (
              <p className="text-sm text-[#737373] leading-relaxed mb-8 border-l-2 border-[#E5E5E5] pl-4">
                {service.description}
              </p>
            )}

            <div className="flex items-center gap-3 mb-6 p-4 bg-[#F5F5F5]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="1.5">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
              <p className="text-[12px] text-[#737373]">
                Duration: <span className="font-medium text-[#0A0A0A]">{service.durationMinutes} minutes</span>
              </p>
            </div>

            {openDays.length > 0 && (
              <div className="mb-8 p-4 border border-[#E5E5E5] rounded-lg">
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-2">Availability</p>
                <p className="text-[12px] text-[#737373]">
                  {openDays.join(', ')}
                  {hoursLabel && ` · ${hoursLabel}`}
                </p>
              </div>
            )}

            {availability && availability.depositPercent > 0 && (
              <div className="mb-8 p-4 border border-[#E5E5E5] text-[12px] text-[#737373] leading-relaxed rounded-lg">
                <span className="font-medium text-[#0A0A0A]">{availability.depositPercent}% deposit</span> required when booking. The balance is due at the salon.
              </div>
            )}

            <div className="flex gap-3">
              <Link
                href={`/${slug}/services/${serviceId}/book`}
                className="flex-1 flex items-center justify-center gap-3 bg-[#0A0A0A] text-white py-4 text-[0.75rem] font-medium uppercase tracking-[0.14em] hover:bg-[#1A1A1A] transition-colors"
              >
                Book Appointment
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12"/>
                  <polyline points="12 5 19 12 12 19"/>
                </svg>
              </Link>
              <button
                onClick={() => !pending && toggle(serviceId)}
                disabled={pending}
                aria-label={saved ? 'Remove from saved' : 'Save service'}
                className="w-14 border border-[#E5E5E5] flex items-center justify-center hover:border-[#0A0A0A] transition-colors flex-shrink-0 disabled:opacity-50 rounded-lg"
              >
                <svg width="18" height="18" viewBox="0 0 24 24"
                  fill={saved ? '#0A0A0A' : 'none'} stroke="#0A0A0A" strokeWidth="1.8">
                  <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* ── Related Services ──────────────────────────────────────── */}
        {related.length > 0 && (
          <div className="mt-16 pt-12 border-t border-[#E5E5E5]">
            <h2 className="text-[13px] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-8">Related Services</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
              {related.map((sv) => {
                const thumb = sv.imageUrls?.[0] ?? sv.imageUrl ?? null;
                return (
                  <Link key={sv.id} href={`/${slug}/services/${sv.id}`} className="group block">
                    <div className="relative aspect-[3/4] overflow-hidden bg-[#F5F5F5] mb-3 rounded-lg">
                      {thumb ? (
                        <Image src={thumb} alt={sv.name} fill sizes="25vw" className="object-cover group-hover:scale-105 transition-transform duration-500" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1">
                            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
                            <circle cx="12" cy="9" r="2.5"/>
                          </svg>
                        </div>
                      )}
                    </div>
                    <p className="text-sm font-medium text-[#0A0A0A] mb-1 truncate">{sv.name}</p>
                    <p className="text-[0.75rem] text-[#737373] tnum">{formatCurrency(sv.salePrice ?? sv.price)}</p>
                    <p className="text-[0.6875rem] text-[#737373] mt-0.5">{sv.durationMinutes} min</p>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
