'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../../../context/AuthContext';
import { getOrdersForCustomerInStore, getUser, setUser, upsertStoreCustomer, getProduct, rateOrder, createReturnRequest, getFashionStyleById, getAppointmentsByCustomer } from '../../../../lib/firestore';
import { useStore, useCart, useWishlist } from '../layout';
import type { Order, UserProfile, Product, FashionStyle, Appointment } from '../../../../lib/types';
import Badge, { orderStatusBadge } from '../../../../components/Badge';
import StarRating from '../../../../components/StarRating';
import { formatDate, formatCurrency } from '../../../../lib/firestore';
import Link from 'next/link';
import Image from 'next/image';
import toast from 'react-hot-toast';
import { updateProfile } from 'firebase/auth';
import { auth } from '../../../../../config/firebase';
import CopyButton from '../../../../components/CopyButton';
import PageLoader from '../../../../components/PageLoader';
import { toWhatsAppNumber } from '@/lib/whatsapp';

// ─── Types ────────────────────────────────────────────────────────────────────

type Tab = 'overview' | 'orders' | 'appointments' | 'wishlist' | 'payments' | 'profile' | 'support';

const BASE_TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>,
  },
  {
    id: 'orders',
    label: 'Orders',
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg>,
  },
  {
    id: 'appointments',
    label: 'Appointments',
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  },
  {
    id: 'wishlist',
    label: 'Wishlist',
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>,
  },
  {
    id: 'payments',
    label: 'Payments',
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
  },
  {
    id: 'profile',
    label: 'Profile',
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  },
  {
    id: 'support',
    label: 'Support',
    icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  },
];

// ─── Overview tab ──────────────────────────────────────────────────────────────

function OverviewTab({ orders, storeId, onTabChange }: { orders: Order[]; storeId: string; onTabChange: (t: Tab) => void }) {
  const totalSpent  = orders.filter((o) => !['cancelled', 'pending_payment'].includes(o.status)).reduce((s, o) => s + o.total, 0);
  const pending     = orders.filter((o) => o.status === 'pending_payment').length;
  const delivered   = orders.filter((o) => o.status === 'delivered').length;

  const stats = [
    { label: 'Total Orders',  value: orders.length },
    { label: 'Total Spent',   value: formatCurrency(totalSpent) },
    { label: 'Pending',       value: pending },
    { label: 'Delivered',     value: delivered },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="bg-[#F9F9F9] border border-[#EFEFEF] px-4 py-4 rounded-lg">
            <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">{s.label}</p>
            <p className="text-xl font-medium tracking-tight text-[#0A0A0A]">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="border border-[#E5E5E5] bg-white rounded-lg">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Recent Orders</p>
          <button onClick={() => onTabChange('orders')}
            className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors">
            View all
          </button>
        </div>
        {orders.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-[#737373] mb-4">No orders yet.</p>
            <Link href={`/${storeId}`}
              className="rounded-full bg-black text-white px-5 py-2.5 text-[0.75rem] font-medium hover:bg-black/80 transition-colors">
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {orders.slice(0, 4).map((o) => (
              <div key={o.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0A0A0A] truncate">#{o.id.slice(0, 10)}</p>
                  <p className="text-[0.75rem] text-[#737373]">{formatDate(o.createdAt)} · {o.items.length} item{o.items.length !== 1 ? 's' : ''}</p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <p className="text-sm font-medium text-[#0A0A0A] hidden sm:block tnum">{formatCurrency(o.total)}</p>
                  <Badge variant={orderStatusBadge(o.status)}>{o.status.replace('_', ' ')}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Orders tab ────────────────────────────────────────────────────────────────

function OrdersTab({ orders, storeId, vendorEmail, storeName }: {
  orders: Order[];
  storeId: string;
  vendorEmail: string;
  storeName: string;
}) {
  const [selected, setSelected]   = useState<Order | null>(null);
  const [ratingScore, setRatingScore] = useState(0);
  const [ratingHover, setRatingHover] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [localRatings, setLocalRatings] = useState<Record<string, { score: number; comment?: string }>>({});

  // Return request state — reset whenever selected order changes
  const [returnReason,    setReturnReason]    = useState('');
  const [returnWhatsapp,  setReturnWhatsapp]  = useState('');
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [returnSubmitted, setReturnSubmitted]   = useState(false);
  const [returnedOrderIds, setReturnedOrderIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setReturnReason('');
    setReturnWhatsapp('');
    setReturnSubmitting(false);
    setReturnSubmitted(!!selected?.returnRequestedAt || (selected ? returnedOrderIds.has(selected.id) : false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  async function submitReturn() {
    if (!selected) return;
    if (!returnReason.trim()) { toast.error('Please describe the reason for your return'); return; }
    setReturnSubmitting(true);
    try {
      await createReturnRequest({
        storeId:          selected.storeId,
        orderId:          selected.id,
        storeName,
        vendorEmail,
        customerName:     selected.customerName,
        customerEmail:    selected.customerEmail,
        customerWhatsapp: returnWhatsapp.trim() || undefined,
        reason:           returnReason.trim(),
      });
      setReturnSubmitted(true);
      setReturnedOrderIds((prev) => { const s = new Set(prev); s.add(selected.id); return s; });
      toast.success('Return request submitted. The vendor will be in touch.');
      fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'vendor_return_request',
          data: {
            vendorName:       storeName,
            storeName,
            vendorEmail,
            orderId:          selected.id,
            customerName:     selected.customerName,
            customerEmail:    selected.customerEmail,
            customerWhatsapp: returnWhatsapp.trim() || undefined,
            reason:           returnReason.trim(),
          },
        }),
      }).catch(() => {});
    } catch {
      toast.error('Failed to submit. Please try again.');
    } finally {
      setReturnSubmitting(false);
    }
  }

  async function submitOrderRating(order: Order) {
    if (ratingScore === 0) return;
    setSubmittingRating(true);
    try {
      await rateOrder(storeId, order.id, ratingScore, ratingComment.trim());
      setLocalRatings((prev) => ({ ...prev, [order.id]: { score: ratingScore, comment: ratingComment.trim() } }));
      setRatingScore(0);
      setRatingComment('');
      toast.success('Thank you for your rating!');
    } catch {
      toast.error('Failed to submit rating');
    } finally {
      setSubmittingRating(false);
    }
  }

  if (selected) {
    // Filter empty address lines (simplified checkout only stores address + phone)
    const addressLines = [
      selected.shippingAddress.fullName,
      selected.shippingAddress.address,
      selected.shippingAddress.city && selected.shippingAddress.state
        ? `${selected.shippingAddress.city}, ${selected.shippingAddress.state}`
        : selected.shippingAddress.city || selected.shippingAddress.state || null,
      selected.shippingAddress.postalCode || null,
      selected.shippingAddress.country || null,
      selected.shippingAddress.phone,
    ].filter(Boolean) as string[];

    return (
      <div className="space-y-4">
        <button onClick={() => setSelected(null)}
          className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors flex items-center gap-1.5">
          Back to Orders
        </button>

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Order</p>
            <p className="text-sm font-medium text-[#0A0A0A] truncate">#{selected.id.slice(0, 14)}</p>
            <p className="text-[0.75rem] text-[#737373] mt-0.5">{formatDate(selected.createdAt)}</p>
          </div>
          <Badge variant={orderStatusBadge(selected.status)} className="flex-shrink-0">
            {selected.status.replace('_', ' ')}
          </Badge>
        </div>

        {selected.status === 'pending_payment' && selected.paymentMethod === 'bank_transfer' && (
          <div className="border border-amber-300 bg-amber-50 px-4 py-4 rounded-lg">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-amber-700 mb-1">Bank Transfer Pending</p>
            <p className="text-sm text-amber-800 leading-relaxed">
              Transfer {formatCurrency(selected.total)} to your vendor&apos;s bank account and upload your receipt. Your order will be processed once confirmed.
            </p>
          </div>
        )}

        {/* Items */}
        <div className="border border-[#E5E5E5] bg-white overflow-hidden rounded-lg">
          <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Items</p>
          </div>
          <div className="divide-y divide-[#E5E5E5]">
            {selected.items.map((item) => (
              <div key={item.productId} className="px-4 sm:px-5 py-3 flex items-center gap-3">
                {item.imageUrl ? (
                  <div className="relative w-11 h-11 border border-[#E5E5E5] flex-shrink-0 rounded-lg">
                    <Image src={item.imageUrl} alt={item.productName} fill className="object-cover" />
                  </div>
                ) : (
                  <div className="w-11 h-11 border border-[#E5E5E5] bg-[#F5F5F5] flex-shrink-0 rounded-lg" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#0A0A0A] truncate">{item.productName}</p>
                  <p className="text-[0.75rem] text-[#737373] tnum">Qty {item.quantity} × {formatCurrency(item.price)}</p>
                </div>
                <p className="text-sm font-medium flex-shrink-0 tnum">{formatCurrency(item.price * item.quantity)}</p>
              </div>
            ))}
            <div className="px-4 sm:px-5 py-3 flex justify-between bg-[#F9F9F9]">
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Total</p>
              <p className="text-sm font-medium tnum">{formatCurrency(selected.total)}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Delivery address */}
          <div className="border border-[#E5E5E5] bg-white rounded-lg">
            <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Delivery Address</p>
            </div>
            <div className="px-4 sm:px-5 py-4 space-y-1">
              {addressLines.map((l, i) => <p key={i} className="text-sm text-[#737373] break-words">{l}</p>)}
            </div>
          </div>

          {/* Payment */}
          <div className="border border-[#E5E5E5] bg-white rounded-lg">
            <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Payment</p>
            </div>
            <div className="px-4 sm:px-5 py-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Method</p>
                <p className="text-sm text-[#0A0A0A]">
                  {selected.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online'}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Status</p>
                <Badge variant={orderStatusBadge(selected.status)}>{selected.status.replace('_', ' ')}</Badge>
              </div>
              {selected.receiptUrl && (
                <a href={selected.receiptUrl} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                  View Receipt
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Order rating */}
        {selected.status === 'delivered' && (
          <div className="border border-[#E5E5E5] bg-white rounded-lg">
            <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Rate This Order</p>
            </div>
            <div className="px-4 sm:px-5 py-4">
              {(selected.customerRating || localRatings[selected.id]) ? (
                <div className="flex items-center gap-3">
                  <StarRating rating={(selected.customerRating?.score ?? localRatings[selected.id]?.score) ?? 0} size="md" />
                  <p className="text-[0.75rem] text-[#737373]">You rated this order</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-2">How was your experience?</p>
                    <StarRating
                      rating={ratingScore}
                      size="md"
                      interactive
                      hovered={ratingHover}
                      onHover={setRatingHover}
                      onLeave={() => setRatingHover(0)}
                      onRate={setRatingScore}
                    />
                  </div>
                  <textarea
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder="Tell the vendor about your experience (optional)..."
                    rows={2}
                    className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black resize-none rounded-lg"
                  />
                  <button
                    onClick={() => submitOrderRating(selected)}
                    disabled={ratingScore === 0 || submittingRating}
                    className="rounded-full bg-black text-white px-5 py-2.5 text-[0.75rem] font-medium hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {submittingRating && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                    Submit Rating
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Return / Refund */}
        {selected.status === 'delivered' && (
          <div className="border border-[#E5E5E5] bg-white rounded-lg">
            <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Return / Refund</p>
            </div>
            {returnSubmitted ? (
              <div className="px-4 sm:px-5 py-5 flex items-center gap-3">
                <div className="w-7 h-7 bg-accent flex items-center justify-center flex-shrink-0">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-[#0A0A0A]">Return Request Submitted</p>
                  <p className="text-[0.75rem] text-[#737373] mt-0.5">The vendor has been notified and will contact you shortly.</p>
                </div>
              </div>
            ) : (
              <div className="px-4 sm:px-5 py-5 space-y-3">
                <p className="text-sm text-[#737373]">Not satisfied? Describe the issue and we&apos;ll notify the vendor to arrange a return or refund.</p>
                <textarea
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="e.g. wrong item received, damaged, not as described..."
                  rows={3}
                  className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black resize-none rounded-lg"
                />
                <div>
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1.5">WhatsApp Number <span className="font-normal normal-case tracking-normal">(optional, so the vendor can reach you directly)</span></p>
                  <input
                    type="tel"
                    value={returnWhatsapp}
                    onChange={(e) => setReturnWhatsapp(e.target.value.replace(/[^\d+\s()-]/g, ''))}
                    placeholder="e.g. +2348012345678"
                    className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black rounded-lg"
                  />
                </div>
                <button
                  onClick={submitReturn}
                  disabled={!returnReason.trim() || returnSubmitting}
                  className="rounded-full bg-black text-white px-5 py-2.5 text-[0.75rem] font-medium hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {returnSubmitting && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  Request Return
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="border border-[#E5E5E5] bg-white px-8 py-16 text-center rounded-lg">
        <p className="text-sm text-[#737373] mb-5">You haven&apos;t placed any orders yet.</p>
        <Link href={`/${storeId}`}
          className="rounded-full bg-black text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-black/80 transition-colors">
          Start Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
      {orders.map((o) => (
        <div key={o.id} onClick={() => setSelected(o)}
          className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#F9F9F9] cursor-pointer transition-colors">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#0A0A0A]">#{o.id.slice(0, 12)}</p>
            <p className="text-[0.75rem] text-[#737373] mt-0.5">{formatDate(o.createdAt)} · {o.items.length} item{o.items.length !== 1 ? 's' : ''}</p>
            {o.status === 'delivered' && !o.returnRequestedAt && !returnedOrderIds.has(o.id) && (
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mt-0.5">Request return</p>
            )}
            {(o.returnRequestedAt || returnedOrderIds.has(o.id)) && (
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-green-700 mt-0.5">Return requested</p>
            )}
          </div>
          <div className="flex items-center gap-4 flex-shrink-0">
            <p className="text-sm font-medium hidden sm:block tnum">{formatCurrency(o.total)}</p>
            <Badge variant={orderStatusBadge(o.status)}>{o.status.replace('_', ' ')}</Badge>
            <svg className="hidden text-[#CCCCCC] sm:block" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Wishlist tab ─────────────────────────────────────────────────────────────

function WishlistTab({ storeId, slug, isFashion }: { storeId: string; slug: string; isFashion?: boolean }) {
  const { wishlist, toggle } = useWishlist();
  const { addItem } = useCart();
  const { store } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [fashionStyles, setFashionStyles] = useState<FashionStyle[]>([]);
  const [loading, setLoading]   = useState(true);
  const [removing, setRemoving] = useState<string | null>(null);

  useEffect(() => {
    if (wishlist.length === 0) {
      setProducts([]); setFashionStyles([]); setLoading(false); return;
    }
    setLoading(true);
    if (isFashion) {
      Promise.all(wishlist.map((id) => getFashionStyleById(storeId, id)))
        .then((results) => { setFashionStyles(results.filter(Boolean) as FashionStyle[]); setLoading(false); })
        .catch(() => setLoading(false));
    } else {
      Promise.all(wishlist.map((id) => getProduct(storeId, id)))
        .then((results) => { setProducts(results.filter(Boolean) as Product[]); setLoading(false); })
        .catch(() => setLoading(false));
    }
  }, [wishlist, storeId, isFashion]);

  async function handleRemove(productId: string) {
    setRemoving(productId);
    await toggle(productId);
    setRemoving(null);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <PageLoader />
      </div>
    );
  }

  const isEmpty = isFashion ? fashionStyles.length === 0 : products.length === 0;

  if (isEmpty) {
    return (
      <div className="border border-[#E5E5E5] bg-white px-8 py-16 text-center rounded-lg">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1.5" className="mx-auto mb-4">
          <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
        </svg>
        <p className="text-sm text-[#737373] mb-5">Your wishlist is empty.</p>
        <Link href={isFashion ? `/${slug}/styles` : `/${slug}`}
          className="rounded-full bg-black text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-black/80 transition-colors">
          {isFashion ? 'Browse Styles' : store?.storeType === 'restaurant' ? 'Browse Menu' : 'Browse Products'}
        </Link>
      </div>
    );
  }

  if (isFashion) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {fashionStyles.map((s) => (
          <div key={s.id} className="border border-[#E5E5E5] bg-white flex flex-col rounded-lg">
            <Link href={`/${slug}/styles/${s.id}`}>
              <div className="relative bg-[#F5F5F5] overflow-hidden aspect-[3/4] rounded-lg">
                {s.imageUrls?.[0] ? (
                  <Image src={s.imageUrls[0]} alt={s.name} fill className="object-cover hover:scale-[1.03] transition-transform duration-500" />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-[#CCCCCC]">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                      <path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.57a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.57a2 2 0 00-1.34-2.23z"/>
                    </svg>
                  </div>
                )}
              </div>
            </Link>
            <div className="px-4 py-4 flex flex-col flex-1">
              <Link href={`/${slug}/styles/${s.id}`}>
                <p className="text-sm font-medium text-[#0A0A0A] leading-snug mb-1 hover:underline underline-offset-2">{s.name}</p>
              </Link>
              {s.salePrice ? (
                <p className="text-base font-medium tracking-tight mb-4">
                  <span className="text-red-600 tnum">{formatCurrency(s.salePrice)}</span>
                  <span className="text-[#737373] line-through text-sm ml-2 tnum">{formatCurrency(s.basePrice)}</span>
                </p>
              ) : (
                <p className="text-base font-medium tracking-tight text-[#0A0A0A] mb-4 tnum">From {formatCurrency(s.basePrice)}</p>
              )}
              <div className="flex gap-2 mt-auto">
                <Link
                  href={`/${slug}/styles/${s.id}/order`}
                  className="flex-1 border border-[#0A0A0A] text-[#0A0A0A] py-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-center hover:bg-[#0A0A0A] hover:text-white transition-colors rounded-lg"
                >
                  Order Style
                </Link>
                <button
                  onClick={() => handleRemove(s.id)}
                  disabled={removing === s.id}
                  className="w-10 border border-[#E5E5E5] flex items-center justify-center hover:border-red-400 hover:text-red-500 transition-colors disabled:opacity-40 rounded-lg"
                  aria-label="Remove from wishlist"
                >
                  {removing === s.id ? (
                    <span className="w-3 h-3 border-2 border-current border-t-transparent animate-spin" />
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {products.map((p) => (
        <div key={p.id} className="border border-[#E5E5E5] bg-white flex flex-col rounded-lg">
          {/* Image */}
          <Link href={`/${slug}/product/${p.id}`}>
            <div className="relative bg-[#F5F5F5] overflow-hidden" style={{ aspectRatio: '4/3' }}>
              {p.imageUrls[0] ? (
                <Image src={p.imageUrls[0]} alt={p.name} fill className="object-cover hover:scale-[1.03] transition-transform duration-500" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-[#CCCCCC]">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                    <rect x="3" y="3" width="18" height="18"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                  </svg>
                </div>
              )}
              {p.stock === 0 && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Sold Out</p>
                </div>
              )}
            </div>
          </Link>

          {/* Info */}
          <div className="px-4 py-4 flex flex-col flex-1">
            <Link href={`/${slug}/product/${p.id}`}>
              <p className="text-sm font-medium text-[#0A0A0A] leading-snug mb-1 hover:underline underline-offset-2">{p.name}</p>
            </Link>
            <p className="text-base font-medium tracking-tight text-[#0A0A0A] mb-4 tnum">{formatCurrency(p.price)}</p>
            <div className="flex gap-2 mt-auto">
              <button
                onClick={() => addItem({ productId: p.id, name: p.name, price: p.price, imageUrl: p.imageUrls[0], stock: p.stock })}
                disabled={p.stock === 0}
                className="flex-1 border border-[#0A0A0A] text-[#0A0A0A] py-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] hover:bg-accent hover:border-accent hover:text-white transition-all duration-200 disabled:opacity-25 disabled:cursor-not-allowed disabled:border-[#E5E5E5] rounded-lg"
              >
                {p.stock === 0 ? 'Sold Out' : 'Add to Cart'}
              </button>
              <button
                onClick={() => handleRemove(p.id)}
                disabled={removing === p.id}
                className="w-10 border border-[#E5E5E5] flex items-center justify-center hover:border-red-400 hover:text-red-500 transition-colors disabled:opacity-40 rounded-lg"
                aria-label="Remove from wishlist"
              >
                {removing === p.id ? (
                  <span className="w-3 h-3 border-2 border-current border-t-transparent animate-spin" />
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Profile tab ───────────────────────────────────────────────────────────────

function ProfileTab({ profile, userId, storeId }: { profile: UserProfile | null; userId: string; storeId: string }) {
  const [name, setName]       = useState(profile?.displayName ?? '');
  const [phone, setPhone]     = useState(profile?.phone ?? '');
  const [address, setAddress] = useState(profile?.savedAddress ?? '');
  const [saving, setSaving]   = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: name.trim() });
      await setUser(userId, {
        displayName: name.trim(),
        ...(phone   ? { phone }                        : {}),
        ...(address ? { savedAddress: address.trim() } : {}),
      } as Partial<UserProfile>, 'customer');
      // Keep the vendor's customer record in sync
      await upsertStoreCustomer(storeId, userId, {
        uid: userId,
        displayName: name.trim(),
        email: profile?.email ?? '',
        ...(phone   ? { phone }                : {}),
        ...(address ? { address: address.trim() } : {}),
      });
      toast.success('Profile saved');
    } catch {
      toast.error('Failed to save profile');
    } finally {
      setSaving(false);
    }
  }

  const ic = 'w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors';
  const lc = 'text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1.5 block';

  return (
    <div className="max-w-md space-y-5">
      <form onSubmit={handleSave} className="border border-[#E5E5E5] bg-white rounded-lg">

        {/* Personal details */}
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Personal Details</p>
        </div>
        <div className="px-5 py-5 space-y-4">
          <div>
            <label className={lc}>Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className={ic} />
          </div>
          <div>
            <label className={lc}>Email Address</label>
            <input value={profile?.email ?? ''} disabled className={`${ic} opacity-50 cursor-not-allowed`} />
            <p className="text-[0.6875rem] text-[#737373] mt-1.5">Email cannot be changed here.</p>
          </div>
          <div>
            <label className={lc}>Phone Number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234..." className={ic} />
          </div>
        </div>

        {/* Shipping address — single line */}
        <div className="px-5 py-4 border-t border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Default Shipping Address</p>
          <p className="text-[0.75rem] text-[#737373] mt-1">Auto-filled at checkout.</p>
        </div>
        <div className="px-5 py-5">
          <div>
            <label className={lc}>Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 15 Allen Avenue, Ikeja, Lagos"
              className={ic}
            />
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#E5E5E5]">
          <button type="submit" disabled={saving}
            className="rounded-full bg-black text-white px-6 py-2.5 text-[0.75rem] font-medium hover:bg-black/80 transition-colors disabled:opacity-40 flex items-center gap-2">
            {saving && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
            Save Profile
          </button>
        </div>
      </form>

      <div className="border border-[#E5E5E5] bg-white rounded-lg">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Account</p>
        </div>
        <div className="px-5 py-4">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Customer ID</p>
          <p className="text-[0.75rem] font-mono text-[#737373]">{userId}</p>
        </div>
      </div>
    </div>
  );
}


// ─── Payments tab ─────────────────────────────────────────────────────────────

function PaymentsTab({
  orders,
  store,
}: {
  orders: Order[];
  store: ReturnType<typeof useStore>['store'];
}) {
  const pending   = orders.filter((o) => o.status === 'pending_payment' && o.paymentMethod === 'bank_transfer');
  const history   = orders.filter((o) => o.status !== 'pending_payment' && o.status !== 'cancelled');
  const totalPaid = history.reduce((s, o) => s + o.total, 0);

  return (
    <div className="space-y-6">

      {/* Summary cards — single row, values clip cleanly */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { label: 'Total Paid',   value: formatCurrency(totalPaid) },
          { label: 'Pending',      value: pending.length },
          { label: 'Confirmed',    value: history.length },
        ].map((s) => (
          <div key={s.label} className="bg-[#F9F9F9] border border-[#EFEFEF] px-3 sm:px-4 py-3 sm:py-4 overflow-hidden rounded-lg">
            <p className="text-[0.5rem] sm:text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1 truncate">{s.label}</p>
            <p className="text-base sm:text-xl font-medium tracking-tight text-[#0A0A0A] truncate">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Pending bank transfers */}
      {pending.length > 0 && (
        <div className="border border-amber-300 overflow-hidden">
          <div className="px-4 py-3 border-b border-amber-300 bg-amber-50 flex items-center gap-2">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#B45309" strokeWidth="2" className="flex-shrink-0">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-amber-700">
              {pending.length} Pending Bank Transfer{pending.length > 1 ? 's' : ''}
            </p>
          </div>

          <div className="divide-y divide-amber-100 bg-white">
            {pending.map((o) => (
              <div key={o.id} className="px-4 py-4 space-y-4">

                {/* Order header — amount on its own line on mobile */}
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-[#0A0A0A] min-w-0 truncate">Order #{o.id.slice(0, 10)}</p>
                    <p className="text-sm font-medium tracking-tight text-amber-700 flex-shrink-0 tnum">{formatCurrency(o.total)}</p>
                  </div>
                  <p className="text-[0.75rem] text-[#737373] mt-0.5">{formatDate(o.createdAt)}</p>
                </div>

                {/* Bank details — each row stacks label above value */}
                {store?.bankAccountNumber ? (
                  <div className="bg-[#F9F9F9] border border-[#E5E5E5] px-4 py-4 space-y-3 rounded-lg">
                    <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Transfer Details</p>

                    <div className="space-y-3 divide-y divide-[#E5E5E5]">
                      {/* Bank */}
                      <div className="pt-0">
                        <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Bank</p>
                        <p className="text-sm font-medium text-[#0A0A0A]">{store.bankName}</p>
                      </div>

                      {/* Account number */}
                      <div className="pt-3">
                        <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1.5">Account No.</p>
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="text-base font-mono font-medium text-[#0A0A0A] tracking-wider min-w-0 truncate flex-1">
                            {store.bankAccountNumber}
                          </p>
                          <CopyButton text={store.bankAccountNumber} />
                        </div>
                      </div>

                      {/* Account name */}
                      <div className="pt-3">
                        <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Account Name</p>
                        <p className="text-sm text-[#0A0A0A]">{store.bankAccountName}</p>
                      </div>

                      {/* Amount */}
                      <div className="pt-3">
                        <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1.5">Amount to Transfer</p>
                        <div className="flex items-center gap-2">
                          <p className="text-lg font-medium text-amber-700 tracking-tight tnum">{formatCurrency(o.total)}</p>
                          <CopyButton text={String(o.total)} />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#737373]">Contact the vendor for bank transfer details.</p>
                )}

                {/* Receipt status */}
                {o.receiptUrl ? (
                  <div className="flex items-start gap-2 text-green-600">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="flex-shrink-0 mt-0.5">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    <p className="text-[0.75rem] font-medium text-green-600 leading-relaxed">
                      Receipt uploaded, awaiting vendor confirmation
                    </p>
                  </div>
                ) : (
                  <p className="text-[0.75rem] text-[#737373] leading-relaxed">
                    After transferring, go to the <strong className="text-[#0A0A0A]">Orders</strong> tab to upload your receipt.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment history */}
      <div className="border border-[#E5E5E5] bg-white overflow-hidden rounded-lg">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Payment History</p>
        </div>
        {history.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-[#737373]">No confirmed payments yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {history.map((o) => (
              <div key={o.id} className="px-4 sm:px-5 py-4">
                <div className="flex items-start justify-between gap-3 min-w-0">
                  {/* Left */}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#0A0A0A] truncate">#{o.id.slice(0, 10)}</p>
                    <p className="text-[0.75rem] text-[#737373] mt-0.5">{formatDate(o.createdAt)}</p>
                    <p className="text-[0.75rem] text-[#737373] mt-0.5">
                      {o.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online Payment'}
                    </p>
                  </div>
                  {/* Right — stacked, right-aligned */}
                  <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                    <p className="text-sm font-medium text-[#0A0A0A] tnum">{formatCurrency(o.total)}</p>
                    <Badge variant={orderStatusBadge(o.status)}>{o.status.replace('_', ' ')}</Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Appointments tab ──────────────────────────────────────────────────────────

function AppointmentsTab({ appointments, slug }: { appointments: Appointment[]; slug: string }) {
  function statusColor(s: string) {
    if (s === 'confirmed') return 'bg-green-50 text-green-700';
    if (s === 'cancelled') return 'bg-red-50 text-red-600';
    if (s === 'completed') return 'bg-[#F5F5F5] text-[#737373]';
    return 'bg-amber-50 text-amber-700';
  }

  if (appointments.length === 0) {
    return (
      <div className="border border-[#E5E5E5] bg-white px-8 py-16 text-center rounded-lg">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1.5" className="mx-auto mb-4">
          <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
        </svg>
        <p className="text-sm text-[#737373] mb-5">No appointments booked yet.</p>
        <Link href={`/${slug}/services`}
          className="rounded-full bg-black text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-black/80 transition-colors">
          Browse Services
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {appointments.map((appt) => (
        <div key={appt.id} className="border border-[#E5E5E5] bg-white p-5 rounded-lg">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <p className="text-sm font-medium text-[#0A0A0A]">{appt.serviceName}</p>
              <p className="text-[0.75rem] text-[#737373] mt-0.5">
                {new Date(appt.date + 'T00:00:00').toLocaleDateString('en-NG', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                {' '}&middot;{' '}{appt.startTime} &ndash; {appt.endTime}
              </p>
            </div>
            <span className={`text-[0.6875rem] font-medium uppercase tracking-[0.14em] px-2.5 py-1 ${statusColor(appt.status)}`}>
              {appt.status}
            </span>
          </div>
          <div className="flex items-center justify-between text-[0.75rem] text-[#737373]">
            <span>{appt.serviceDurationMinutes} min</span>
            <span className="font-medium text-[#0A0A0A] tnum">{formatCurrency(appt.servicePrice)}</span>
          </div>
          {appt.customerNote && (
            <p className="mt-2 text-[0.75rem] text-[#737373] italic">&ldquo;{appt.customerNote}&rdquo;</p>
          )}
          <p className="mt-2 text-[0.6875rem] text-[#CCCCCC]">Ref: {appt.id.slice(0, 8).toUpperCase()}</p>
        </div>
      ))}
    </div>
  );
}

// ─── Support tab ───────────────────────────────────────────────────────────────

const FAQS = [
  { q: 'How do I track my order?', a: 'Go to the Orders tab in your account. Each order shows its current status: Pending, Processing, Shipped, or Delivered. You will be notified as your order progresses.' },
  { q: 'Can I cancel my order?', a: 'Contact the vendor directly using the details below as soon as possible. Once an order is marked "Processing" or later, cancellation may not be possible.' },
  { q: 'How does bank transfer payment work?', a: 'Select "Bank Transfer" at checkout. You\'ll see the vendor\'s bank details. Transfer the exact amount, then upload a photo of your receipt. The vendor verifies the transfer and confirms your order.' },
  { q: 'My payment was confirmed but my order is still pending. What do I do?', a: 'The vendor reviews receipts manually. If it has been more than 48 hours, contact the vendor directly using the details below.' },
  { q: 'How do I return or exchange a product?', a: 'Return and exchange policies are set by each vendor. Contact the store directly to initiate a return. Include your order ID and reason for the return.' },
  { q: 'How long does delivery take?', a: 'Delivery timelines vary by vendor and location. Check your order for estimated delivery, or contact the vendor for more details.' },
];

function SupportTab({ store }: { store: ReturnType<typeof useStore>['store'] }) {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      {/* Contact cards */}
      {(store?.contactEmail || store?.contactPhone || store?.whatsappNumber) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {store?.contactEmail && (
            <a href={`mailto:${store.contactEmail}`}
              className="border border-[#E5E5E5] bg-white px-5 py-5 flex items-center gap-4 hover:border-black transition-colors group rounded-lg">
              <div className="w-9 h-9 border border-[#E5E5E5] flex items-center justify-center flex-shrink-0 group-hover:border-accent group-hover:bg-accent group-hover:text-white transition-all rounded-lg">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Email</p>
                <p className="text-sm font-medium text-[#0A0A0A] mt-0.5 truncate">{store.contactEmail}</p>
              </div>
            </a>
          )}
          {store?.contactPhone && (
            <a href={`tel:${store.contactPhone}`}
              className="border border-[#E5E5E5] bg-white px-5 py-5 flex items-center gap-4 hover:border-black transition-colors group rounded-lg">
              <div className="w-9 h-9 border border-[#E5E5E5] flex items-center justify-center flex-shrink-0 group-hover:border-accent group-hover:bg-accent group-hover:text-white transition-all rounded-lg">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.8a19.79 19.79 0 01-3.07-8.67A2 2 0 012.18 1h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 8.09a16 16 0 006 6l1.45-1.41a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 14.92z"/>
                </svg>
              </div>
              <div>
                <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Phone</p>
                <p className="text-sm font-medium text-[#0A0A0A] mt-0.5">{store.contactPhone}</p>
              </div>
            </a>
          )}
          {store?.whatsappNumber && (
            <a
              href={`https://wa.me/${toWhatsAppNumber(store.whatsappNumber)}?text=${encodeURIComponent('Hi, I need help with my order.')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="border border-[#E5E5E5] bg-white px-5 py-5 flex items-center gap-4 hover:border-[#25D366] hover:bg-[#f0fdf4] transition-colors group rounded-lg"
            >
              <div className="w-9 h-9 border border-[#E5E5E5] flex items-center justify-center flex-shrink-0 group-hover:border-[#25D366] group-hover:bg-[#25D366] group-hover:text-white transition-all text-[#737373] rounded-lg">
                {/* WhatsApp icon */}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </div>
              <div>
                <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] group-hover:text-[#16a34a]">WhatsApp</p>
                <p className="text-sm font-medium text-[#0A0A0A] mt-0.5">{store.whatsappNumber}</p>
              </div>
            </a>
          )}
        </div>
      )}

      {/* FAQs */}
      <div className="border border-[#E5E5E5] bg-white rounded-lg">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Frequently Asked Questions</p>
        </div>
        {FAQS.map((faq, i) => (
          <div key={i} className={i !== FAQS.length - 1 ? 'border-b border-[#E5E5E5]' : ''}>
            <button
              onClick={() => setOpenFaq(openFaq === i ? null : i)}
              className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#F9F9F9] transition-colors">
              <p className="text-sm font-medium text-[#0A0A0A]">{faq.q}</p>
              <motion.span
                animate={{ rotate: openFaq === i ? 45 : 0 }} transition={{ duration: 0.18 }}
                className="text-xl text-[#737373] font-light flex-shrink-0 leading-none">
                +
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {openFaq === i && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }}
                  className="overflow-hidden">
                  <p className="px-5 pb-4 text-sm text-[#737373] leading-relaxed">{faq.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function CustomerAccountPage() {
  const params       = useParams();
  const slug         = params.slug as string;
  const router       = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const { store } = useStore();

  const [orders, setOrders]             = useState<Order[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [customer, setCustomer]         = useState<UserProfile | null>(null);
  const [loading, setLoading]           = useState(true);
  const [activeTab, setActiveTab]       = useState<Tab>('overview');
  const [signingOut, setSigningOut]     = useState(false);

  const isSalon = store?.storeType === 'salon';
  const TABS = BASE_TABS.filter((t) => {
    if (t.id === 'appointments') return isSalon;
    if (t.id === 'orders') return !isSalon;
    if (t.id === 'payments') return !isSalon;
    return true;
  });

  // Honour ?tab=wishlist (or any valid tab) from header links
  useEffect(() => {
    const t = searchParams.get('tab') as Tab | null;
    const valid: Tab[] = ['overview', 'orders', 'appointments', 'wishlist', 'payments', 'profile', 'support'];
    if (t && valid.includes(t)) setActiveTab(t);
  }, [searchParams]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push(`/store/${slug}/auth`); return; }
    if (!store) return;
    if (store.storeType === 'salon') {
      Promise.all([
        getAppointmentsByCustomer(store.id, user.email ?? ''),
        getUser(user.uid),
      ]).then(([appts, customerProfile]) => {
        setAppointments(appts);
        setCustomer(customerProfile);
        setLoading(false);
      });
    } else {
      Promise.all([
        getOrdersForCustomerInStore(store.id, user.uid),
        getUser(user.uid),
      ]).then(([storeOrders, customerProfile]) => {
        setOrders(storeOrders);
        setCustomer(customerProfile);
        setLoading(false);
      });
    }
  }, [user, authLoading, store, slug, router]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    await signOut();
    router.push(`/${slug}`);
  }

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-12 flex items-center justify-center">
        <PageLoader />
      </div>
    );
  }

  const initials = (customer?.displayName ?? user?.email ?? 'U')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-10">

      {/* ── Back to store ─────────────────────────────────────────────── */}
      <Link
        href={`/${slug}`}
        className="inline-flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors mb-6"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
        </svg>
        Back to {store?.name ?? 'Store'}
      </Link>

      {/* ── Account header ────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          {/* Avatar */}
          <div className="w-12 h-12 bg-accent flex items-center justify-center flex-shrink-0">
            <span className="text-[13px] font-medium text-white">{initials}</span>
          </div>
          <div>
            <h1 className="text-xl font-medium tracking-tight text-[#0A0A0A]">
              {customer?.displayName ?? user?.email?.split('@')[0]}
            </h1>
            <p className="text-[0.75rem] text-[#737373]">
              {isSalon
                ? `${appointments.length} appointment${appointments.length !== 1 ? 's' : ''} at ${store?.name}`
                : `${orders.length} order${orders.length !== 1 ? 's' : ''} at ${store?.name}`}
            </p>
          </div>
        </div>

        <button
          onClick={handleSignOut}
          disabled={signingOut}
          className="rounded-full flex items-center gap-1.5 text-[0.75rem] font-medium text-[#737373] hover:text-[#0A0A0A] transition-colors border border-[#E5E5E5] px-3 sm:px-4 py-2 hover:border-black disabled:opacity-50 disabled:cursor-not-allowed">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:hidden">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
          <span className="hidden sm:inline">{signingOut ? 'Signing Out…' : 'Sign Out'}</span>
          <span className="sm:hidden text-[0.625rem]">{signingOut ? '…' : 'Out'}</span>
        </button>
      </div>

      {/* ── Tab bar ───────────────────────────────────────────────────── */}
      <div className="mb-7 overflow-x-auto rounded-full bg-[#F5F5F5] p-1">
        <div role="tablist" aria-label="Account sections" className="flex min-w-max gap-1">
          {TABS.map((tab) => (
            <button key={tab.id} role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-full px-4 sm:px-5 py-2.5 text-[0.75rem] font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id ? 'bg-[#0A0A0A] text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
              }`}>
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Tab content ───────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <OverviewTab orders={orders} storeId={slug} onTabChange={setActiveTab} />
      )}
      {activeTab === 'appointments' && (
        <AppointmentsTab appointments={appointments} slug={slug} />
      )}
      {activeTab === 'orders' && (
        <OrdersTab
          orders={orders}
          storeId={slug}
          vendorEmail={store?.vendorEmail ?? ''}
          storeName={store?.name ?? ''}
        />
      )}
      {activeTab === 'wishlist' && (
        <WishlistTab storeId={store?.id ?? ''} slug={slug} isFashion={store?.storeType === 'fashion'} />
      )}
      {activeTab === 'payments' && (
        <PaymentsTab orders={orders} store={store} />
      )}
      {activeTab === 'profile' && user && (
        <ProfileTab profile={customer} userId={user.uid} storeId={store?.id ?? ''} />
      )}
      {activeTab === 'support' && (
        <SupportTab store={store} />
      )}
    </div>
  );
}
