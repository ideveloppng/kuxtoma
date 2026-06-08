'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getProduct } from '../../../../../lib/firestore';
import type { Product } from '../../../../../lib/types';
import { useStore, useCart, useWishlist } from '../../layout';
import { formatCurrency } from '../../../../../lib/firestore';
import Image from 'next/image';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function ProductPage() {
  const params    = useParams();
  const slug      = params.slug as string;
  const productId = params.productId as string;
  const router    = useRouter();
  const { store } = useStore();
  const { addItem, count } = useCart();
  const { isWishlisted, toggle: toggleWishlist } = useWishlist();

  const [product, setProduct]   = useState<Product | null>(null);
  const [loading, setLoading]   = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty]           = useState(1);
  const [added, setAdded]       = useState(false);

  useEffect(() => {
    if (!store) return;
    getProduct(store.id, productId).then((p) => {
      setProduct(p);
      setLoading(false);
    });
  }, [store, productId]);

  function handleAdd() {
    if (!product || product.stock === 0) return;
    for (let i = 0; i < qty; i++) {
      addItem({
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrls[0],
        stock: product.stock,
      });
    }
    setAdded(true);
    toast.success(`${qty > 1 ? qty + '× ' : ''}${product.name} added to cart`);
    setTimeout(() => setAdded(false), 2500);
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 animate-pulse">
          <div className="bg-[#F5F5F5]" style={{ aspectRatio: '1' }} />
          <div className="space-y-4 pt-4">
            <div className="h-4 bg-[#F0F0F0] w-1/4" />
            <div className="h-8 bg-[#F0F0F0] w-3/4" />
            <div className="h-6 bg-[#F0F0F0] w-1/3" />
            <div className="h-20 bg-[#F0F0F0]" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-20 text-center">
        <p className="text-sm text-[#737373] mb-4">Product not found.</p>
        <Link href={`/store/${slug}`}
          className="bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors">
          Back to Store
        </Link>
      </div>
    );
  }

  const inStock = product.stock > 0;
  const lowStock = product.stock > 0 && product.stock <= 5;

  return (
    <div className="bg-white min-h-screen">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10">

        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-8">
          <Link href={`/store/${slug}`} className="hover:text-[#0A0A0A] transition-colors">
            {store?.name ?? 'Store'}
          </Link>
          <span>/</span>
          {product.category && (
            <>
              <Link href={`/store/${slug}?category=${encodeURIComponent(product.category)}`}
                className="hover:text-[#0A0A0A] transition-colors">
                {product.category}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="text-[#737373] truncate max-w-[180px]">{product.name}</span>
        </nav>

        {/* Product layout */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-16">

          {/* ── Left: Images ──────────────────────────────────────────── */}
          <div className="space-y-3">
            {/* Main image */}
            <div className="relative bg-[#F9F9F9] overflow-hidden" style={{ aspectRatio: '1' }}>
              {product.imageUrls[activeImg] ? (
                <Image
                  src={product.imageUrls[activeImg]}
                  alt={product.name}
                  fill
                  className="object-cover"
                  priority
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#CCCCCC]">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                    <rect x="3" y="3" width="18" height="18"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                  </svg>
                  <p className="text-[10px] font-bold uppercase tracking-widest">No Image</p>
                </div>
              )}

              {/* Out of stock overlay */}
              {!inStock && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#737373]">Sold Out</p>
                </div>
              )}
            </div>

            {/* Thumbnail strip */}
            {product.imageUrls.length > 1 && (
              <div className="flex gap-2 flex-wrap">
                {product.imageUrls.map((url, i) => (
                  <button key={i} onClick={() => setActiveImg(i)}
                    className={`relative w-16 h-16 sm:w-20 sm:h-20 overflow-hidden border-2 transition-colors ${
                      activeImg === i ? 'border-black' : 'border-transparent opacity-50 hover:opacity-100'
                    }`}>
                    <Image src={url} alt="" fill className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Right: Details ────────────────────────────────────────── */}
          <div className="flex flex-col">

            {/* Category */}
            {product.category && (
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-3">
                {product.category}
              </p>
            )}

            {/* Name */}
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tighter text-[#0A0A0A] leading-tight mb-4">
              {product.name}
            </h1>

            {/* Price */}
            <p className="text-3xl font-bold tracking-tighter text-[#0A0A0A] mb-5">
              {formatCurrency(product.price)}
            </p>

            {/* Stock status */}
            <div className="mb-6">
              {!inStock ? (
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-red-400" />
                  <p className="text-[11px] font-bold uppercase tracking-widest text-red-500">Out of Stock</p>
                </div>
              ) : lowStock ? (
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-amber-400" />
                  <p className="text-[11px] font-bold uppercase tracking-widest text-amber-600">
                    Only {product.stock} left
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-400" />
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#AAAAAA]">
                    In Stock
                  </p>
                </div>
              )}
            </div>

            {/* Description */}
            {product.description && (
              <p className="text-sm text-[#737373] leading-relaxed mb-8 border-t border-[#F0F0F0] pt-6">
                {product.description}
              </p>
            )}

            {/* Quantity + Add to Cart */}
            {inStock && (
              <div className="space-y-3 mb-6">
                {/* Qty selector */}
                <div className="flex items-center gap-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] w-20">Quantity</p>
                  <div className="flex items-center border border-[#E5E5E5]">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="w-9 h-9 flex items-center justify-center text-[#737373] hover:text-black hover:bg-[#F9F9F9] transition-colors border-r border-[#E5E5E5] text-lg leading-none"
                    >
                      −
                    </button>
                    <span className="w-10 h-9 flex items-center justify-center text-sm font-bold text-[#0A0A0A]">
                      {qty}
                    </span>
                    <button
                      onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                      className="w-9 h-9 flex items-center justify-center text-[#737373] hover:text-black hover:bg-[#F9F9F9] transition-colors border-l border-[#E5E5E5] text-lg leading-none"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Add to cart + wishlist */}
                <div className="flex gap-2">
                  <button
                    onClick={handleAdd}
                    className={`flex-1 py-4 text-[11px] font-bold uppercase tracking-[0.2em] transition-all duration-300 ${
                      added
                        ? 'bg-green-600 text-white'
                        : 'bg-black text-white hover:bg-black/80'
                    }`}
                  >
                    {added ? '✓ Added to Cart' : 'Add to Cart'}
                  </button>
                  <button
                    onClick={() => product && toggleWishlist(product.id)}
                    aria-label={product && isWishlisted(product.id) ? 'Remove from wishlist' : 'Save to wishlist'}
                    className="w-14 border border-[#E5E5E5] flex items-center justify-center hover:border-black transition-colors"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24"
                      fill={product && isWishlisted(product.id) ? '#0A0A0A' : 'none'}
                      stroke="#0A0A0A" strokeWidth="1.8">
                      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
                    </svg>
                  </button>
                </div>
              </div>
            )}

            {!inStock && (
              <div className="flex gap-2 mb-6">
                <button disabled
                  className="flex-1 py-4 text-[11px] font-bold uppercase tracking-[0.2em] bg-[#F0F0F0] text-[#AAAAAA] cursor-not-allowed">
                  Out of Stock
                </button>
                <button
                  onClick={() => product && toggleWishlist(product.id)}
                  className="w-14 border border-[#E5E5E5] flex items-center justify-center hover:border-black transition-colors"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24"
                    fill={product && isWishlisted(product.id) ? '#0A0A0A' : 'none'}
                    stroke="#0A0A0A" strokeWidth="1.8">
                    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
                  </svg>
                </button>
              </div>
            )}

            {/* Meta */}
            <div className="border-t border-[#F0F0F0] pt-5 space-y-2">
              {product.sku && (
                <div className="flex items-center gap-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA] w-20">SKU</p>
                  <p className="text-sm font-mono text-[#737373]">{product.sku}</p>
                </div>
              )}
              {product.category && (
                <div className="flex items-center gap-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA] w-20">Category</p>
                  <Link
                    href={`/store/${slug}?category=${encodeURIComponent(product.category)}`}
                    className="text-sm text-[#737373] hover:text-[#0A0A0A] transition-colors hover:underline underline-offset-2"
                  >
                    {product.category}
                  </Link>
                </div>
              )}
            </div>

            {/* Continue shopping */}
            <div className="mt-8 pt-6 border-t border-[#F0F0F0]">
              <Link
                href={`/store/${slug}`}
                className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
                </svg>
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
