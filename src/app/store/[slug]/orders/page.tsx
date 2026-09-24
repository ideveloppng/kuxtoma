'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../../context/AuthContext';
import { useStore } from '../layout';
import { getOrdersForCustomerInStore, rateOrder } from '../../../../lib/firestore';
import type { Order } from '../../../../lib/types';
import Badge, { orderStatusBadge } from '../../../../components/Badge';
import { formatDate, formatCurrency } from '../../../../lib/firestore';
import StarRating from '../../../../components/StarRating';
import Link from 'next/link';
import { orderStatusText, formatScheduledTime } from '../../../../lib/restaurant';
import Image from 'next/image';
import toast from 'react-hot-toast';
import PageLoader from '../../../../components/PageLoader';

// ─── Order detail view ────────────────────────────────────────────────────────

function OrderDetail({
  order,
  storeId,
  vendorEmail,
  storeName,
  onBack,
  onRated,
  onReturnRequested,
}: {
  order: Order;
  storeId: string;
  vendorEmail: string;
  storeName: string;
  onBack: () => void;
  onRated: (orderId: string, score: number, comment: string) => void;
  onReturnRequested: (orderId: string) => void;
}) {
  const addressLines = [
    order.shippingAddress.fullName,
    order.shippingAddress.address,
    order.shippingAddress.city && order.shippingAddress.state
      ? `${order.shippingAddress.city}, ${order.shippingAddress.state}`
      : order.shippingAddress.city || order.shippingAddress.state || null,
    order.shippingAddress.postalCode || null,
    order.shippingAddress.country || null,
    order.shippingAddress.phone,
  ].filter(Boolean) as string[];

  const [ratingScore,     setRatingScore]     = useState(0);
  const [ratingHover,     setRatingHover]     = useState(0);
  const [ratingComment,   setRatingComment]   = useState('');
  const [submitting,      setSubmitting]      = useState(false);
  const [submitted,       setSubmitted]       = useState(false);

  const existingRating = order.customerRating;
  const showRatingForm = order.status === 'delivered' && !existingRating && !submitted;
  const showRatingDone = order.status === 'delivered' && (existingRating || submitted);

  // Return request
  const [returnReason,    setReturnReason]    = useState('');
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [returnSubmitted,  setReturnSubmitted]  = useState(!!order.returnRequestedAt);
  const showReturnForm = order.status === 'delivered' && !returnSubmitted;

  async function submitReturn() {
    if (!returnReason.trim()) { toast.error('Please describe your reason for the return'); return; }
    setReturnSubmitting(true);
    try {
      const res = await fetch('/api/return-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId:       order.id,
          storeId,
          customerEmail: order.customerEmail,
          reason:        returnReason.trim(),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body.error ?? 'Failed to submit. Please try again.');
        return;
      }
      setReturnSubmitted(true);
      onReturnRequested(order.id);
      toast.success('Return request submitted. The vendor will be in touch.');
      // Notify vendor via email
      fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'vendor_return_request',
          data: {
            vendorName:    storeName,
            storeName,
            vendorEmail,
            orderId:       order.id,
            customerName:  order.customerName,
            customerEmail: order.customerEmail,
            reason:        returnReason.trim(),
          },
        }),
      }).catch(() => {});
    } catch {
      toast.error('Failed to submit. Please try again.');
    } finally {
      setReturnSubmitting(false);
    }
  }

  async function submitRating() {
    if (ratingScore === 0) { toast.error('Please select a star rating'); return; }
    setSubmitting(true);
    try {
      await rateOrder(storeId, order.id, ratingScore, ratingComment.trim());
      onRated(order.id, ratingScore, ratingComment.trim());
      setSubmitted(true);
      toast.success('Thanks for your feedback!');
    } catch {
      toast.error('Failed to submit rating');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-8 space-y-5">
      <button onClick={onBack}
        className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors flex items-center gap-1.5">
        Back to Orders
      </button>

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Order</p>
          <h2 className="text-lg font-medium tracking-tight text-[#0A0A0A] truncate">#{order.id.slice(0, 14)}</h2>
          <p className="text-sm text-[#737373] mt-0.5">{formatDate(order.createdAt)}</p>
          {order.fulfillmentType && (
            <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#737373] mt-1">
              {order.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'}
              {order.scheduledFor ? ` · Scheduled ${formatScheduledTime(order.scheduledFor.toDate())}` : ''}
            </p>
          )}
        </div>
        <Badge variant={orderStatusBadge(order.status)} className="flex-shrink-0">
          {orderStatusText(order)}
        </Badge>
      </div>

      {/* Pending bank transfer notice */}
      {order.status === 'pending_payment' && order.paymentMethod === 'bank_transfer' && (
        <div className="border border-amber-300 bg-amber-50 px-4 py-4 rounded-lg">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-amber-700 mb-1">Payment Pending</p>
          <p className="text-sm text-amber-800 leading-relaxed">
            Please transfer {formatCurrency(order.total)} to your vendor&apos;s bank account and upload your receipt.
            Your order will be processed once confirmed.
          </p>
        </div>
      )}

      {/* Items */}
      <div className="border border-[#E5E5E5] bg-white overflow-hidden rounded-lg">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Items</p>
        </div>
        <div className="divide-y divide-[#E5E5E5]">
          {order.items.map((item, idx) => (
            <div key={`${item.productId}-${idx}`} className="px-4 sm:px-5 py-3 flex items-center gap-3">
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
                {item.modifiers?.length ? (
                  <p className="text-[0.75rem] text-[#737373] truncate">{item.modifiers.map((m) => m.optionName).join(', ')}</p>
                ) : null}
                {item.note && <p className="text-[0.75rem] text-[#737373] italic truncate">&ldquo;{item.note}&rdquo;</p>}
              </div>
              <p className="text-sm font-medium flex-shrink-0 tnum">{formatCurrency(item.price * item.quantity)}</p>
            </div>
          ))}
          <div className="px-4 sm:px-5 py-3 flex justify-between bg-[#F9F9F9]">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Total</p>
            <p className="text-sm font-medium tnum">{formatCurrency(order.total)}</p>
          </div>
        </div>
      </div>

      {/* Shipping address */}
      <div className="border border-[#E5E5E5] bg-white rounded-lg">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">
            {order.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery Address'}
          </p>
        </div>
        <div className="px-4 sm:px-5 py-4 space-y-1">
          {addressLines.map((line, i) => (
            <p key={i} className="text-sm text-[#737373]">{line}</p>
          ))}
        </div>
      </div>

      {/* Payment */}
      <div className="border border-[#E5E5E5] bg-white rounded-lg">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Payment</p>
        </div>
        <div className="px-4 sm:px-5 py-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Method</p>
            <p className="text-sm text-[#0A0A0A]">
              {order.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online Payment'}
            </p>
          </div>
          <div className="flex items-center justify-between gap-4">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Status</p>
            <Badge variant={orderStatusBadge(order.status)}>{orderStatusText(order)}</Badge>
          </div>
          {order.receiptUrl && (
            <a href={order.receiptUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors mt-1">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              View Receipt
            </a>
          )}
        </div>
      </div>

      {/* ── Order rating ── */}
      {showRatingForm && (
        <div className="border border-[#E5E5E5] bg-white rounded-lg">
          <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Rate Your Experience</p>
          </div>
          <div className="px-4 sm:px-5 py-5 space-y-4">
            <p className="text-sm text-[#737373]">How was your overall experience with this order?</p>
            <div>
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-2">Your Rating</p>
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
              placeholder="Share any comments about your order (optional)..."
              rows={3}
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black resize-none rounded-lg"
            />
            <button
              onClick={submitRating}
              disabled={ratingScore === 0 || submitting}
              className="rounded-full bg-black text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              Submit Rating
            </button>
          </div>
        </div>
      )}

      {showRatingDone && (
        <div className="border border-[#E5E5E5] bg-white rounded-lg">
          <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Your Rating</p>
          </div>
          <div className="px-4 sm:px-5 py-4 space-y-2">
            <StarRating
              rating={existingRating?.score ?? ratingScore}
              size="md"
            />
            {(existingRating?.comment || ratingComment) && (
              <p className="text-sm text-[#737373]">{existingRating?.comment ?? ratingComment}</p>
            )}
          </div>
        </div>
      )}

      {/* ── Return request ── */}
      {order.status === 'delivered' && (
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
            <div className="px-4 sm:px-5 py-5 space-y-4">
              <p className="text-sm text-[#737373]">Not satisfied with your order? Describe the issue and we&apos;ll notify the vendor to arrange a return or refund.</p>
              <textarea
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Describe the reason for your return (e.g. wrong item, damaged, not as described)..."
                rows={3}
                className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black resize-none rounded-lg"
              />
              <button
                onClick={submitReturn}
                disabled={!returnReason.trim() || returnSubmitting}
                className="rounded-full bg-black text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CustomerOrdersPage() {
  const params  = useParams();
  const slug    = params.slug as string;
  const { store } = useStore();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [orders, setOrders]     = useState<Order[]>([]);
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState<Order | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push(`/store/${slug}/auth`); return; }
    if (!store) return;
    getOrdersForCustomerInStore(store.id, user.uid).then((o) => {
      setOrders(o);
      setLoading(false);
    });
  }, [user, authLoading, store, slug, router]);

  function handleRated(orderId: string, score: number, comment: string) {
    const update = (o: Order): Order =>
      o.id === orderId
        ? { ...o, customerRating: { score, comment, ratedAt: o.createdAt } }
        : o;
    setOrders((prev) => prev.map(update));
    setSelected((prev) => prev ? update(prev) : null);
  }

  function handleReturnRequested(orderId: string) {
    const update = (o: Order): Order =>
      o.id === orderId ? { ...o, returnRequestedAt: o.createdAt } : o;
    setOrders((prev) => prev.map(update));
    setSelected((prev) => prev ? update(prev) : null);
  }

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-12 flex items-center justify-center">
        <PageLoader />
      </div>
    );
  }

  if (selected && store) {
    return (
      <OrderDetail
        order={selected}
        storeId={store.id}
        vendorEmail={store?.vendorEmail ?? ''}
        storeName={store?.name ?? ''}
        onBack={() => setSelected(null)}
        onRated={handleRated}
        onReturnRequested={handleReturnRequested}
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Customer Portal</p>
        <h1 className="text-2xl font-medium tracking-tight text-[#0A0A0A]">My Orders</h1>
      </div>

      {orders.length === 0 ? (
        <div className="border border-[#E5E5E5] bg-white px-6 py-16 text-center rounded-lg">
          <p className="text-sm text-[#737373] mb-6">You haven&apos;t placed any orders yet.</p>
          <Link href={`/${slug}`}
            className="rounded-full bg-black text-white px-6 py-3 text-[0.75rem] font-medium hover:bg-black/80 transition-colors">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
          {orders.map((order) => (
            <div key={order.id} onClick={() => setSelected(order)}
              className="px-4 sm:px-5 py-4 flex items-start justify-between gap-3 hover:bg-[#F9F9F9] cursor-pointer transition-colors">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#0A0A0A] truncate">#{order.id.slice(0, 12)}</p>
                <p className="text-[0.75rem] text-[#737373] mt-0.5">
                  {formatDate(order.createdAt)} · {order.items.length} item{order.items.length !== 1 ? 's' : ''}
                </p>
                {order.status === 'delivered' && !order.customerRating && (
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-amber-600 mt-1">Rate this order</p>
                )}
                {order.status === 'delivered' && !order.returnRequestedAt && (
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mt-0.5">Request return</p>
                )}
                {order.returnRequestedAt && (
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-green-700 mt-0.5">Return requested</p>
                )}
              </div>
              <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                <p className="text-sm font-medium text-[#0A0A0A] tnum">{formatCurrency(order.total)}</p>
                <Badge variant={orderStatusBadge(order.status)}>
                  {orderStatusText(order)}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
