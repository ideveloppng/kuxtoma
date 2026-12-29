'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  getProduct, getProductsForStore,
  getProductReviews, createProductReview, hasCustomerReviewed,
  getOrdersForCustomerInStore, trackEvent,
} from '../../../../../lib/firestore';
import type { Product, ProductReview } from '../../../../../lib/types';
import { useStore, useCart, useWishlist } from '../../layout';
import { formatCurrency, formatDate } from '../../../../../lib/firestore';
import { useAuth } from '../../../../../context/AuthContext';
import Image from 'next/image';
import Link from 'next/link';
import toast from 'react-hot-toast';
import StarRating from '../../../../../components/StarRating';
import { toWhatsAppNumber } from '@/lib/whatsapp';

// ─── Video helper ─────────────────────────────────────────────────────────────

function getYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('?')[0];
    if (u.hostname.includes('youtube.com')) return u.searchParams.get('v');
  } catch { /* ignore */ }
  return null;
}

function getPlatformName(url: string): string {
  try {
    const host = new URL(url).hostname.replace('www.', '');
    if (host.includes('tiktok'))    return 'TikTok';
    if (host.includes('instagram')) return 'Instagram';
    if (host.includes('youtube') || host.includes('youtu.be')) return 'YouTube';
    if (host.includes('twitter') || host.includes('x.com'))    return 'X / Twitter';
    if (host.includes('facebook'))  return 'Facebook';
    if (host.includes('vimeo'))     return 'Vimeo';
    return 'Video';
  } catch { return 'Video'; }
}

function ProductVideo({ url }: { url: string }) {
  const youtubeId = getYouTubeId(url);
  const platform  = getPlatformName(url);

  if (youtubeId) {
    return (
      <div className="mb-8 border-t border-[#F0F0F0] pt-6">
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-3">Product Video</p>
        <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
          <iframe
            src={`https://www.youtube.com/embed/${youtubeId}`}
            title="Product video"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 w-full h-full border border-[#E5E5E5]"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mb-8 border-t border-[#F0F0F0] pt-6">
      <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-3">Product Video</p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 border border-[#E5E5E5] bg-[#F9F9F9] hover:bg-[#F0F0F0] px-4 py-3.5 transition-colors group w-fit rounded-lg"
      >
        {/* Play icon */}
        <span className="w-8 h-8 bg-black flex items-center justify-center flex-shrink-0 group-hover:bg-black/80 transition-colors">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
            <polygon points="5,3 19,12 5,21"/>
          </svg>
        </span>
        <span className="text-sm font-medium text-[#0A0A0A]">Watch on {platform}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2" className="ml-1">
          <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
        </svg>
      </a>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function ProductPage() {
  const params    = useParams();
  const slug      = params.slug as string;
  const productId = params.productId as string;
  const router    = useRouter();
  const { store } = useStore();
  const { addItem, count } = useCart();
  const { isWishlisted, toggle: toggleWishlist, isPending: isWishlistPending } = useWishlist();
  const { user, profile } = useAuth();

  // Restaurants sell from the menu page so required add-ons can't be skipped.
  useEffect(() => {
    if (store?.storeType === 'restaurant') router.replace(`/${slug}`);
  }, [store?.storeType, slug, router]);

  const [product, setProduct]       = useState<Product | null>(null);
  const [related, setRelated]       = useState<Product[]>([]);
  const [loading, setLoading]       = useState(true);
  const [activeImg, setActiveImg]   = useState(0);
  const [qty, setQty]               = useState(1);
  const [added, setAdded]           = useState(false);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});

  // Reviews
  const [reviews, setReviews]               = useState<ProductReview[]>([]);
  const [canReview, setCanReview]           = useState(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [reviewCheckDone, setReviewCheckDone] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewHover, setReviewHover]   = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!store) return;
    setActiveImg(0);
    setQty(1);
    setSelectedOptions({});
    setReviews([]);
    setCanReview(false);
    setAlreadyReviewed(false);
    setReviewRating(0);
    setReviewComment('');

    Promise.all([
      getProduct(store.id, productId),
      getProductsForStore(store.id),
      getProductReviews(store.id, productId),
    ]).then(([p, all, revs]) => {
      setProduct(p);
      if (p) trackEvent(store.id, 'product_view', { id: p.id, name: p.name }).catch(() => {});
      setReviews(revs);
      if (p) {
        const others = all.filter((x) => x.id !== productId && x.isActive);
        const sameCategory = others.filter((x) => x.category && x.category === p.category);
        const rest = others.filter((x) => !x.category || x.category !== p.category);
        setRelated([...sameCategory, ...rest].slice(0, 4));
      }
      setLoading(false);
    });
  }, [store, productId]);

  // Check review eligibility when user + product are known
  useEffect(() => {
    if (!user || !store || !product) return;
    Promise.all([
      getOrdersForCustomerInStore(store.id, user.uid),
      hasCustomerReviewed(store.id, product.id, user.uid),
    ]).then(([orders, reviewed]) => {
      const hasPurchased = orders.some(
        (o) => o.status === 'delivered' && o.items.some((i) => i.productId === product.id)
      );
      setCanReview(hasPurchased);
      setAlreadyReviewed(reviewed);
      setReviewCheckDone(true);
    });
  }, [user, store, product]);

  const [linkCopied, setLinkCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      toast.error('Could not copy link');
    }
  }

  async function shareProduct() {
    const url = window.location.href;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: product?.name ?? '', url });
      } catch { /* user cancelled */ }
    } else {
      await copyLink();
    }
  }

  async function submitReview() {
    if (!user || !store || !product || reviewRating === 0) return;
    setSubmittingReview(true);
    try {
      await createProductReview(store.id, product.id, {
        storeId: store.id,
        productId: product.id,
        productName: product.name,
        customerId: user.uid,
        customerName: profile?.displayName ?? user.email ?? 'Customer',
        orderId: '',
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      const fresh = await getProductReviews(store.id, product.id);
      setReviews(fresh);
      setProduct((prev) => prev ? {
        ...prev,
        reviewCount: fresh.length,
        avgRating: Math.round((fresh.reduce((s, r) => s + r.rating, 0) / fresh.length) * 10) / 10,
      } : null);
      setAlreadyReviewed(true);
      setReviewRating(0);
      setReviewComment('');
      toast.success('Review submitted!');
    } catch {
      toast.error('Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  }

  const hasVariants = (product?.variantOptions?.length ?? 0) > 0;
  const allOptionsSelected = hasVariants && product !== null &&
    product.variantOptions!.every((opt) => selectedOptions[opt.name]);
  const selectedVariant = (hasVariants && allOptionsSelected && product)
    ? (product.variants?.find((v) =>
        Object.entries(selectedOptions).every(([k, sv]) => v.options[k] === sv)
      ) ?? null)
    : null;

  const effectiveStock = selectedVariant
    ? selectedVariant.stock
    : hasVariants ? 0 : (product?.stock ?? 0);
  const effectivePrice = selectedVariant?.price ?? product?.salePrice ?? product?.price ?? 0;

  function handleAdd() {
    if (!product) return;
    if (hasVariants && !allOptionsSelected) {
      toast.error('Please select all options');
      return;
    }
    if (effectiveStock === 0) return;
    const cartLabel = selectedVariant
      ? Object.entries(selectedVariant.options).map(([k, v]) => `${k}: ${v}`).join(', ')
      : undefined;
    for (let i = 0; i < qty; i++) {
      addItem({
        productId: product.id,
        name: product.name,
        price: effectivePrice,
        imageUrl: product.imageUrls[0],
        stock: effectiveStock,
        variantId: selectedVariant?.id,
        variantLabel: cartLabel,
      });
    }
    setAdded(true);
    toast.success(`${qty > 1 ? qty + '× ' : ''}${product.name}${cartLabel ? ` (${cartLabel})` : ''} added to cart`);
    setTimeout(() => setAdded(false), 2500);
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 animate-pulse">
          <div className="bg-[#F5F5F5]" style={{ aspectRatio: '1' }} />
          <div className="space-y-4 pt-4">
            <div className="h-4 bg-[#F0F0F0] w-1/4 rounded-lg" />
            <div className="h-8 bg-[#F0F0F0] w-3/4 rounded-lg" />
            <div className="h-6 bg-[#F0F0F0] w-1/3 rounded-lg" />
            <div className="h-20 bg-[#F0F0F0] rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-20 text-center">
        <p className="text-sm text-[#737373] mb-4">Product not found.</p>
        <Link href={`/${slug}`}
          className="rounded-full bg-black text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-black/80 transition-colors">
          Back to Store
        </Link>
      </div>
    );
  }

  const inStock = effectiveStock > 0 || (hasVariants && !allOptionsSelected);
  const lowStock = effectiveStock > 0 && effectiveStock <= 5 && allOptionsSelected;

  return (
    <div className="bg-white min-h-screen">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10">

        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-8">
          <Link href={`/${slug}`} className="hover:text-[#0A0A0A] transition-colors">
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
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em]">No Image</p>
                </div>
              )}

              {/* Out of stock overlay */}
              {!inStock && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                  <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Sold Out</p>
                </div>
              )}
            </div>

            {/* Thumbnail strip */}
            {product.imageUrls.length > 1 && (
              <div className="flex gap-2 flex-wrap">
                {product.imageUrls.map((url, i) => (
                  <button key={i} onClick={() => setActiveImg(i)}
                    className={`relative w-16 h-16 sm:w-20 sm:h-20 overflow-hidden rounded-lg border-2 transition-colors ${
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
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-3">
                {product.category}
              </p>
            )}

            {/* Name */}
            <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#0A0A0A] leading-tight mb-4">
              {product.name}
            </h1>

            {/* Price */}
            {!selectedVariant?.price && product?.salePrice ? (
              <div className="flex items-baseline gap-3 mb-2">
                <p className="text-3xl font-medium tracking-tight text-red-600">
                  {formatCurrency(product.salePrice)}
                </p>
                <p className="text-xl font-medium tracking-tight text-[#737373] line-through">
                  {formatCurrency(product.price)}
                </p>
              </div>
            ) : (
              <p className="text-3xl font-medium tracking-tight text-[#0A0A0A] mb-2">
                {formatCurrency(effectivePrice)}
              </p>
            )}

            {/* Rating summary */}
            <div className="mb-5">
              <StarRating rating={product.avgRating ?? 0} count={product.reviewCount ?? 0} size="md" />
            </div>

            {/* Stock status — only for non-variant products (variants show status in the selector) */}
            {!hasVariants && (
              <div className="mb-6">
                {!inStock ? (
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-red-400" />
                    <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-red-500">Out of Stock</p>
                  </div>
                ) : lowStock ? (
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-amber-400" />
                    <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-amber-600">
                      Only {effectiveStock} left
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-400" />
                    <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#737373]">In Stock</p>
                  </div>
                )}
              </div>
            )}

            {/* Variant selectors */}
            {hasVariants && product.variantOptions && (
              <div className="mb-6 space-y-4">
                {product.variantOptions.map((opt) => (
                  <div key={opt.name}>
                    <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-2">
                      {opt.name}
                      {selectedOptions[opt.name] && (
                        <span className="ml-2 normal-case font-normal tracking-normal text-[#0A0A0A]">
                          {selectedOptions[opt.name]}
                        </span>
                      )}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {opt.values.map((val) => {
                        const isSelected = selectedOptions[opt.name] === val;
                        const available = product.variants?.some((v) => {
                          if (v.stock === 0) return false;
                          if (v.options[opt.name] !== val) return false;
                          return Object.entries(selectedOptions).every(
                            ([k, sv]) => k === opt.name || v.options[k] === sv
                          );
                        }) ?? true;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              setSelectedOptions((prev) => ({ ...prev, [opt.name]: val }));
                              setQty(1);
                            }}
                            className={`rounded-full px-4 py-2 text-[0.75rem] font-medium border transition-colors ${
                              isSelected
                                ? 'bg-accent text-white border-accent'
                                : available
                                  ? 'bg-white text-[#0A0A0A] border-[#E5E5E5] hover:border-accent'
                                  : 'bg-[#F5F5F5] text-[#CCCCCC] border-[#E5E5E5] cursor-not-allowed line-through'
                            }`}
                          >
                            {val}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Show selected variant stock status */}
                {allOptionsSelected && selectedVariant && selectedVariant.stock > 0 && selectedVariant.stock <= 5 && (
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-amber-400" />
                    <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-amber-600">
                      Only {selectedVariant.stock} left
                    </p>
                  </div>
                )}
                {allOptionsSelected && selectedVariant && selectedVariant.stock === 0 && (
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-red-400" />
                    <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-red-500">This combination is out of stock</p>
                  </div>
                )}
                {hasVariants && !allOptionsSelected && (
                  <p className="text-[0.75rem] text-[#737373]">Select all options to see availability</p>
                )}
              </div>
            )}

            {/* Description */}
            {product.description && (
              <p className="text-sm text-[#737373] leading-relaxed mb-8 border-t border-[#F0F0F0] pt-6">
                {product.description}
              </p>
            )}

            {/* Product video */}
            {product.videoUrl && <ProductVideo url={product.videoUrl} />}

            {/* Quantity + Add to Cart */}
            {inStock && (
              <div className="space-y-3 mb-6">
                {/* Qty selector */}
                <div className="flex items-center gap-3">
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] w-20">Quantity</p>
                  <div className="flex items-center border border-[#E5E5E5]">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="w-9 h-9 flex items-center justify-center text-[#737373] hover:text-black hover:bg-[#F9F9F9] transition-colors border-r border-[#E5E5E5] text-lg leading-none"
                    >
                      −
                    </button>
                    <span className="w-10 h-9 flex items-center justify-center text-sm font-medium text-[#0A0A0A]">
                      {qty}
                    </span>
                    <button
                      onClick={() => setQty((q) => Math.min(effectiveStock || 1, q + 1))}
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
                    className={`flex-1 rounded-full py-4 text-[0.8125rem] font-medium transition-all duration-300 ${
                      added
                        ? 'bg-green-600 text-white'
                        : 'bg-black text-white hover:bg-black/80'
                    }`}
                  >
                    {added ? '✓ Added to Cart' : 'Add to Cart'}
                  </button>
                  <button
                    onClick={() => product && !isWishlistPending(product.id) && toggleWishlist(product.id)}
                    disabled={!!product && isWishlistPending(product.id)}
                    aria-label={product && isWishlisted(product.id) ? 'Remove from wishlist' : 'Save to wishlist'}
                    className="w-14 border border-[#E5E5E5] flex items-center justify-center hover:border-black transition-colors disabled:opacity-50 rounded-full"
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
                  className="flex-1 rounded-full py-4 text-[0.8125rem] font-medium bg-[#F0F0F0] text-[#737373] cursor-not-allowed">
                  Out of Stock
                </button>
                <button
                  onClick={() => product && !isWishlistPending(product.id) && toggleWishlist(product.id)}
                  disabled={!!product && isWishlistPending(product.id)}
                  className="w-14 border border-[#E5E5E5] flex items-center justify-center hover:border-black transition-colors disabled:opacity-50 rounded-full"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24"
                    fill={product && isWishlisted(product.id) ? '#0A0A0A' : 'none'}
                    stroke="#0A0A0A" strokeWidth="1.8">
                    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
                  </svg>
                </button>
              </div>
            )}

            {/* WhatsApp enquiry */}
            {store?.whatsappNumber && (
              <a
                href={`https://wa.me/${toWhatsAppNumber(store.whatsappNumber)}?text=${encodeURIComponent(
                  `Hi! I'm interested in *${product.name}* (${formatCurrency(product.price)}) from *${store.name}*. Can you assist me with more details or help me place an order?`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2.5 w-full py-3.5 mb-6 bg-[#25D366] hover:bg-[#20bd5a] text-white transition-colors"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                <span className="text-[0.75rem] font-medium uppercase tracking-[0.14em]">
                  {inStock ? 'Buy / Enquire on WhatsApp' : 'Enquire on WhatsApp'}
                </span>
              </a>
            )}

            {/* Share */}
            <div className="border-t border-[#F0F0F0] pt-5 pb-1 flex items-center gap-2">
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mr-1">Share</p>
              <button
                onClick={copyLink}
                className="rounded-full flex items-center gap-1.5 px-3 py-2 border border-[#E5E5E5] hover:border-black transition-colors text-[0.75rem] font-medium text-[#737373] hover:text-[#0A0A0A]"
              >
                {linkCopied ? (
                  <>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                    Copied
                  </>
                ) : (
                  <>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="1"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                    Copy Link
                  </>
                )}
              </button>
              <button
                onClick={shareProduct}
                className="rounded-full flex items-center gap-1.5 px-3 py-2 border border-[#E5E5E5] hover:border-black transition-colors text-[0.75rem] font-medium text-[#737373] hover:text-[#0A0A0A]"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                Share
              </button>
            </div>

            {/* Meta */}
            <div className="border-t border-[#F0F0F0] pt-5 space-y-2">
              {product.sku && (
                <div className="flex items-center gap-3">
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] w-20">SKU</p>
                  <p className="text-sm font-mono text-[#737373]">{product.sku}</p>
                </div>
              )}
              {product.category && (
                <div className="flex items-center gap-3">
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] w-20">Category</p>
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
                href={`/${slug}`}
                className="inline-flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
                </svg>
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>

        {/* ── Reviews ──────────────────────────────────────────────── */}
        <div className="mt-14 pt-10 border-t border-[#F0F0F0]">
          <div className="flex items-baseline justify-between mb-8">
            <div>
              <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">Customer Reviews</p>
              {(product.reviewCount ?? 0) > 0 && (
                <div className="flex items-center gap-3">
                  <StarRating rating={product.avgRating ?? 0} size="md" />
                  <span className="text-2xl font-medium tracking-tight text-[#0A0A0A]">{product.avgRating?.toFixed(1)}</span>
                  <span className="text-sm text-[#737373]">out of 5 · {product.reviewCount} review{product.reviewCount !== 1 ? 's' : ''}</span>
                </div>
              )}
            </div>
          </div>

          {/* Write a review */}
          {user && canReview && !alreadyReviewed && (
            <div className="border border-[#E5E5E5] bg-white mb-8 rounded-lg">
              <div className="px-5 py-4 border-b border-[#E5E5E5]">
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Write a Review</p>
              </div>
              <div className="px-5 py-5 space-y-4">
                <div>
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-2">Your Rating</p>
                  <StarRating
                    rating={reviewRating}
                    size="md"
                    interactive
                    hovered={reviewHover}
                    onHover={setReviewHover}
                    onLeave={() => setReviewHover(0)}
                    onRate={setReviewRating}
                  />
                </div>
                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your experience with this product (optional)..."
                  rows={3}
                  className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black resize-none rounded-lg"
                />
                <button
                  onClick={submitReview}
                  disabled={reviewRating === 0 || submittingReview}
                  className="rounded-full bg-black text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {submittingReview && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  Submit Review
                </button>
              </div>
            </div>
          )}

          {alreadyReviewed && (
            <div className="border border-[#E5E5E5] bg-[#F9F9F9] px-5 py-4 mb-6 flex items-center gap-2 rounded-lg">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              <p className="text-[0.75rem] text-[#737373]">You have already reviewed this product.</p>
            </div>
          )}

          {!user && (
            <div className="border border-[#E5E5E5] bg-white px-5 py-4 mb-6 rounded-lg">
              <p className="text-sm text-[#737373]">
                <Link href={`/${slug}/auth`} className="font-medium text-[#0A0A0A] hover:underline underline-offset-2">Sign in</Link>
                {' '}to leave a review. Only customers who have received this product can review it.
              </p>
            </div>
          )}

          {user && reviewCheckDone && !canReview && !alreadyReviewed && (
            <div className="border border-[#E5E5E5] bg-white px-5 py-4 mb-6 rounded-lg">
              <p className="text-sm text-[#737373]">
                Reviews are available once your order has been delivered. Purchase this product and reviews will unlock after delivery.
              </p>
            </div>
          )}

          {/* Review list */}
          {reviews.length === 0 ? (
            <p className="text-sm text-[#737373]">No reviews yet. Be the first to review this product.</p>
          ) : (
            <div className="space-y-5">
              {reviews.map((r) => (
                <div key={r.id} className="border-b border-[#F0F0F0] pb-5 last:border-0">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <StarRating rating={r.rating} size="sm" />
                      <p className="text-[0.75rem] font-medium text-[#0A0A0A]">{r.customerName}</p>
                    </div>
                    <p className="text-[0.6875rem] text-[#737373]">{formatDate(r.createdAt)}</p>
                  </div>
                  {r.comment && <p className="text-sm text-[#737373] leading-relaxed">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Related products ──────────────────────────────────────── */}
        {related.length > 0 && (
          <div className="mt-16 pt-12 border-t border-[#F0F0F0]">
            <div className="flex items-baseline justify-between mb-6">
              <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">
                {product.category ? `More in ${product.category}` : 'You may also like'}
              </p>
              <Link
                href={`/${slug}`}
                className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors"
              >
                View all
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {related.map((rel) => (
                <a
                  key={rel.id}
                  href={`/${slug}/product/${rel.id}`}
                  className="group relative block overflow-hidden bg-[#F5F5F5] cursor-pointer"
                  style={{ aspectRatio: '3/4' }}
                >
                  {rel.imageUrls[0] ? (
                    <Image
                      src={rel.imageUrls[0]}
                      alt={rel.name}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1">
                        <rect x="3" y="3" width="18" height="18"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                      </svg>
                    </div>
                  )}

                  {/* Gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />

                  {/* Sold out */}
                  {rel.stock === 0 && (
                    <div className="absolute inset-0 z-10 bg-black/50 flex items-center justify-center">
                      <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-white/70">Sold Out</p>
                    </div>
                  )}

                  {/* Details overlay */}
                  <div className="absolute bottom-0 inset-x-0 z-10 p-3">
                    <p className="text-[0.75rem] font-medium text-white/85 leading-snug mb-1.5 line-clamp-2">
                      {rel.name}
                    </p>
                    <p className="text-sm font-medium text-white tnum">{formatCurrency(rel.price)}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
