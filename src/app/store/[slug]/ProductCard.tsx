'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { Product } from '../../../lib/types';
import { useStore, useWishlist } from './layout';
import { Price } from './_templates/parts';

export function HeartButton({ productId }: { productId: string }) {
  const { isWishlisted, toggle, isPending } = useWishlist();
  const saved = isWishlisted(productId);
  return (
    <button
      type="button" className="kt-heart" onClick={() => toggle(productId)} disabled={isPending(productId)}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8">
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
      </svg>
    </button>
  );
}

/** One product. The same parts in every template; store.css arranges them. */
export default function ProductCard({ product: p, onAdd, href }: { product: Product; onAdd: () => void; href: string }) {
  const { template } = useStore();
  const out = p.stock === 0;
  const options = (p.variants?.length ?? 0) > 0;
  const off = p.salePrice !== undefined && p.price > 0 ? Math.round((1 - p.salePrice / p.price) * 100) : 0;
  const label = options ? 'Select options' : 'Add to cart';
  const tag = out ? 'Sold out' : p.salePrice !== undefined ? (template === 'market' && off > 0 ? `${off}% off` : 'Sale') : p.stock <= 5 ? `${p.stock} left` : '';
  return (
    <article className="kt-card" data-out={out || undefined}>
      <div className="shot">
        {p.imageUrls[0]
          ? <Image src={p.imageUrls[0]} alt="" fill className="object-cover" sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />
          : <span className="none">No photo yet</span>}
        {p.imageUrls[1] && <Image src={p.imageUrls[1]} alt="" fill className="object-cover second" sizes="(max-width: 640px) 50vw, 25vw" />}
        {tag && <span className={`tag ${out ? 'out' : p.salePrice !== undefined ? 'sale' : 'low'}`}>{tag}</span>}
      </div>
      <h3><Link href={href}>{p.name}</Link></h3>
      {(p.reviewCount ?? 0) > 0 && (
        <p className="stars">
          <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z" /></svg>
          <span className="sr-only">Rated </span>{(p.avgRating ?? 0).toFixed(1)} <span>({p.reviewCount})</span>
        </p>
      )}
      <Price product={p} />
      <HeartButton productId={p.id} />
      {!out && (
        <button type="button" className="add" onClick={onAdd} aria-label={`${label}, ${p.name}`}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          <span>{label}</span>
        </button>
      )}
    </article>
  );
}
