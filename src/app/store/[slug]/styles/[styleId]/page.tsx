'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { getFashionStyleById, getMeasurementTemplate, formatCurrency } from '../../../../../lib/firestore';
import type { FashionStyle, MeasurementTemplate } from '../../../../../lib/types';
import { useStore, useWishlist } from '../../layout';

export default function StyleDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const styleId = params.styleId as string;
  const { store } = useStore();
  const { isWishlisted, toggle, isPending } = useWishlist();
  const saved = isWishlisted(styleId);
  const pending = isPending(styleId);

  const [style, setStyle] = useState<FashionStyle | null>(null);
  const [template, setTemplate] = useState<MeasurementTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);

  useEffect(() => {
    if (!store) return;
    Promise.all([
      getFashionStyleById(store.id, styleId),
      getMeasurementTemplate(store.id),
    ]).then(([s, t]) => {
      setStyle(s);
      setTemplate(t);
      setLoading(false);
    });
  }, [store, styleId]);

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
              <div className="h-4 bg-[#F0F0F0] w-3/4 rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!style) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-[0.75rem] uppercase tracking-[0.14em] text-[#AAAAAA] mb-4">Style not found</p>
          <Link href={`/${slug}`} className="link-draw text-sm font-medium text-[#0A0A0A]">
            Back to store
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Breadcrumb */}
      <div className="border-b border-[#E5E5E5]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 h-11 flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#AAAAAA]">
          <Link href={`/${slug}`} className="hover:text-[#0A0A0A] transition-colors">Store</Link>
          <span>/</span>
          <span className="text-[#0A0A0A] truncate max-w-[180px]">{style.name}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">

          {/* ── Image Gallery ─────────────────────────────────────────── */}
          <div className="space-y-3">
            <div className="relative aspect-[3/4] overflow-hidden bg-[#F5F5F5] rounded-lg">
              {style.imageUrls?.[activeImg] ? (
                <Image
                  src={style.imageUrls[activeImg]}
                  alt={style.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                  priority
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1">
                    <path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.57a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.57a2 2 0 00-1.34-2.23z"/>
                  </svg>
                </div>
              )}
            </div>
            {/* Thumbnail strip */}
            {(style.imageUrls?.length ?? 0) > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {style.imageUrls.map((url, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`flex-none relative w-16 h-20 overflow-hidden border-2 transition-colors ${
                      i === activeImg ? 'border-[#0A0A0A]' : 'border-transparent'
                    }`}
                  >
                    <Image src={url} alt={`${style.name} ${i + 1}`} fill className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Style Info ────────────────────────────────────────────── */}
          <div className="lg:py-2">
            <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#AAAAAA] mb-3">Bespoke Style</p>
            <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#0A0A0A] leading-tight mb-4">
              {style.name}
            </h1>

            {/* Price */}
            <div className="flex items-baseline gap-3 mb-6">
              <p className="text-2xl font-medium text-[#0A0A0A] tnum">From {formatCurrency(style.basePrice)}</p>
              <p className="text-[0.75rem] text-[#AAAAAA]">+ fabric cost</p>
            </div>

            {/* Description */}
            {style.description && (
              <p className="text-sm text-[#737373] leading-relaxed mb-8 border-l-2 border-[#E5E5E5] pl-4">
                {style.description}
              </p>
            )}

            {/* Turnaround */}
            <div className="flex items-center gap-3 mb-8 p-4 bg-[#F5F5F5]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="1.5">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
              <p className="text-[12px] text-[#737373]">
                Estimated turnaround: <span className="font-medium text-[#0A0A0A]">{style.estimatedDays} day{style.estimatedDays !== 1 ? 's' : ''}</span>
              </p>
            </div>

            {/* Fabric options preview */}
            {template && template.fabrics.length > 0 && (
              <div className="mb-8">
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#AAAAAA] mb-3">Available Fabrics</p>
                <div className="flex flex-wrap gap-2">
                  {template.fabrics.map((f) => (
                    <div key={f.id} className="flex items-center gap-2 border border-[#E5E5E5] px-3 py-2 rounded-lg">
                      {f.imageUrl && (
                        <div className="relative w-5 h-5 rounded-full overflow-hidden flex-shrink-0">
                          <Image src={f.imageUrl} alt={f.name} fill className="object-cover" />
                        </div>
                      )}
                      <span className="text-[0.75rem] font-medium text-[#0A0A0A]">{f.name}</span>
                      {f.priceExtra > 0 && (
                        <span className="text-[0.6875rem] text-[#737373] tnum">+{formatCurrency(f.priceExtra)}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Measurement fields preview */}
            {template && template.fields.length > 0 && (
              <div className="mb-8">
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#AAAAAA] mb-3">Measurements Required</p>
                <div className="flex flex-wrap gap-1.5">
                  {template.fields.map((f) => (
                    <span key={f.id} className="text-[0.6875rem] font-medium px-2.5 py-1 border border-[#E5E5E5] text-[#737373] rounded-lg">
                      {f.label} ({f.unit}){f.required ? '' : ' (optional)'}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Deposit note */}
            {template && template.depositPercent > 0 && (
              <div className="mb-8 p-4 border border-[#E5E5E5] text-[12px] text-[#737373] leading-relaxed rounded-lg">
                <span className="font-medium text-[#0A0A0A]">{template.depositPercent}% deposit</span> required when placing your order. The balance is due upon completion.
              </div>
            )}

            {/* CTA */}
            <div className="flex gap-3">
              <Link
                href={`/${slug}/styles/${styleId}/order`}
                className="flex-1 flex items-center justify-center gap-3 bg-[#0A0A0A] text-white py-4 text-[0.75rem] font-medium uppercase tracking-[0.14em] hover:bg-[#1A1A1A] transition-colors"
              >
                Place Custom Order
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12"/>
                  <polyline points="12 5 19 12 12 19"/>
                </svg>
              </Link>
              <button
                onClick={() => !pending && toggle(styleId)}
                disabled={pending}
                aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                className="w-14 border border-[#E5E5E5] flex items-center justify-center hover:border-[#0A0A0A] transition-colors flex-shrink-0 disabled:opacity-50 rounded-lg"
              >
                <svg width="18" height="18" viewBox="0 0 24 24"
                  fill={saved ? '#0A0A0A' : 'none'} stroke="#0A0A0A" strokeWidth="1.8">
                  <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
                </svg>
              </button>
            </div>

            <p className="text-[0.6875rem] text-center text-[#AAAAAA] mt-3">
              We&apos;ll review your order and contact you to confirm details.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
