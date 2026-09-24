'use client';

import Image from 'next/image';
import { formatCurrency } from '../../../lib/firestore';
import type { Product } from '../../../lib/types';
import { useWishlist } from './layout';
import StarRating from '../../../components/StarRating';

export function HeartButton({ productId }: { productId: string }) {
  const { isWishlisted, toggle, isPending } = useWishlist();
  const saved = isWishlisted(productId);
  const pending = isPending(productId);
  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!pending) toggle(productId); }}
      disabled={pending}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      className="w-7 h-7 flex items-center justify-center flex-shrink-0 rounded-full disabled:opacity-50"
    >
      <svg width="15" height="15" viewBox="0 0 24 24"
        fill={saved ? '#0A0A0A' : 'none'} stroke="#0A0A0A" strokeWidth="2">
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
      </svg>
    </button>
  );
}

export default function ProductCard({ product, onAdd, href }: {
  product: Product;
  onAdd: () => void;
  href: string;
}) {
  return (
    <a href={href} className="group block cursor-pointer">
      {/* ── Image ────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-lg bg-[#F5F5F5] aspect-square">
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
              <rect x="3" y="3" width="18" height="18"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
          </div>
        )}

        {/* SALE badge, top left */}
        {product.salePrice !== undefined && product.stock > 0 && (
          <span className="absolute top-2 left-2 rounded-full bg-red-600 text-white px-2.5 py-0.5 text-[0.625rem] font-medium uppercase tracking-[0.1em]">
            Sale
          </span>
        )}

        {/* Low-stock badge, top left (only if not on sale) */}
        {product.salePrice === undefined && product.stock > 0 && product.stock <= 5 && (
          <span className="absolute top-2 left-2 rounded-full bg-amber-700 text-white px-2.5 py-0.5 text-[0.625rem] font-medium uppercase tracking-[0.1em]">
            {product.stock} left
          </span>
        )}

        {/* Sold out overlay */}
        {product.stock === 0 && (
          <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-white/80">Sold Out</p>
          </div>
        )}
      </div>

      {/* ── Info below image ─────────────────────────────────────── */}
      <div className="pt-2.5 space-y-1">
        {/* Name + wishlist on same row */}
        <div className="flex items-start justify-between gap-1">
          <p className="text-[12px] sm:text-[13px] font-medium text-[#0A0A0A] leading-snug line-clamp-2 flex-1">
            {product.name}
          </p>
          <HeartButton productId={product.id} />
        </div>

        {/* Star rating — always occupies the same height to keep cards even */}
        <div className="h-5 flex items-center">
          {(product.reviewCount ?? 0) > 0 && (
            <StarRating rating={product.avgRating ?? 0} count={product.reviewCount} size="sm" />
          )}
        </div>

        {/* Price */}
        {product.salePrice !== undefined ? (
          <div className="flex items-baseline gap-2">
            <p className="text-sm font-medium tnum text-red-600">{formatCurrency(product.salePrice)}</p>
            <p className="text-xs tnum text-[#737373] line-through">{formatCurrency(product.price)}</p>
          </div>
        ) : (
          <p className="text-sm font-medium tnum text-[#0A0A0A]">{formatCurrency(product.price)}</p>
        )}
      </div>

      {/* ── Add to cart ───────────────────────────────────────────── */}
      {product.stock > 0 && (
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onAdd(); }}
          className="mt-2.5 w-full rounded-full border border-[#0A0A0A] py-2 text-[0.75rem] font-medium text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors duration-200"
        >
          {(product.variants?.length ?? 0) > 0 ? 'Select Options' : 'Add to Cart'}
        </button>
      )}
    </a>
  );
}
