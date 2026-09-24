'use client';

import { useState, useEffect, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useStore } from '../layout';
import { getOrder, formatCurrency, formatDate, createReturnRequest } from '../../../../lib/firestore';
import type { Order } from '../../../../lib/types';
import toast from 'react-hot-toast';
import Badge, { orderStatusBadge } from '../../../../components/Badge';
import { Input } from '../../../../components/Input';
import Button from '../../../../components/Button';
import Image from 'next/image';
import Link from 'next/link';
import { orderStatusText, formatScheduledTime } from '../../../../lib/restaurant';

// ─── Status timeline ──────────────────────────────────────────────────────────

const STATUS_STEPS = [
  { key: 'pending_payment', label: 'Order Placed' },
  { key: 'processing',      label: 'Processing' },
  { key: 'shipped',         label: 'Shipped' },
  { key: 'delivered',       label: 'Delivered' },
];

function foodSteps(fulfillment: 'delivery' | 'pickup') {
  return [
    { key: 'pending_payment', label: 'Order Placed' },
    { key: 'processing',      label: 'Preparing' },
    fulfillment === 'pickup' ? { key: 'ready', label: 'Ready for Pickup' } : { key: 'shipped', label: 'Out for Delivery' },
    { key: 'delivered',       label: fulfillment === 'pickup' ? 'Collected' : 'Delivered' },
  ];
}

function StatusTimeline({ status, fulfillmentType }: { status: string; fulfillmentType?: 'delivery' | 'pickup' }) {
  const steps = fulfillmentType ? foodSteps(fulfillmentType) : STATUS_STEPS;
  // Delivery orders skip 'ready'; show it as still preparing.
  const effective = fulfillmentType === 'delivery' && status === 'ready' ? 'processing' : status;
  if (status === 'cancelled') {
    return (
      <div className="border border-red-200 bg-red-50 px-4 py-3 rounded-lg">
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-red-600">Order Cancelled</p>
      </div>
    );
  }

  const currentIndex = steps.findIndex((s) => s.key === effective);
  const activeIndex = currentIndex === -1 ? 0 : currentIndex;

  return (
    <div className="flex items-start gap-0">
      {steps.map((step, i) => {
        const done    = i < activeIndex;
        const current = i === activeIndex;
        return (
          <div key={step.key} className="flex-1 flex flex-col items-center gap-1.5">
            {/* Connector + dot row */}
            <div className="w-full flex items-center">
              {/* Left connector */}
              <div className={`flex-1 h-0.5 ${i === 0 ? 'invisible' : done || current ? 'bg-accent' : 'bg-[#E5E5E5]'}`} />
              {/* Dot */}
              <div className={`w-3 h-3 rounded-full flex-shrink-0 border-2 ${
                done    ? 'bg-accent border-accent' :
                current ? 'bg-white border-accent' :
                          'bg-white border-[#E5E5E5]'
              }`} />
              {/* Right connector */}
              <div className={`flex-1 h-0.5 ${i === steps.length - 1 ? 'invisible' : done ? 'bg-accent' : 'bg-[#E5E5E5]'}`} />
            </div>
            <p className={`text-[0.625rem] font-medium uppercase tracking-[0.14em]r text-center leading-tight ${
              done || current ? 'text-[#0A0A0A]' : 'text-[#AAAAAA]'
            }`}>
              {step.label}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// ─── Order detail ─────────────────────────────────────────────────────────────

function OrderDetail({
  order,
  slug,
  customerEmail,
  storeId,
  vendorEmail,
  storeName,
}: {
  order: Order;
  slug: string;
  customerEmail: string;
  storeId: string;
  vendorEmail: string;
  storeName: string;
}) {
  const [returnReason,     setReturnReason]     = useState('');
  const [returnWhatsapp,   setReturnWhatsapp]   = useState('');
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [returnSubmitted,  setReturnSubmitted]  = useState(!!order.returnRequestedAt);

  async function submitReturn() {
    if (!returnReason.trim()) { toast.error('Please describe your reason for the return'); return; }
    setReturnSubmitting(true);
    try {
      await createReturnRequest({
        storeId,
        orderId:          order.id,
        storeName,
        vendorEmail,
        customerName:     order.customerName,
        customerEmail:    order.customerEmail,
        customerWhatsapp: returnWhatsapp.trim() || undefined,
        reason:           returnReason.trim(),
      });
      setReturnSubmitted(true);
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
            orderId:          order.id,
            customerName:     order.customerName,
            customerEmail:    order.customerEmail,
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
  const addressLines = [
    order.shippingAddress.fullName,
    order.shippingAddress.address,
    order.shippingAddress.city && order.shippingAddress.state
      ? `${order.shippingAddress.city}, ${order.shippingAddress.state}`
      : order.shippingAddress.city || order.shippingAddress.state || null,
    order.shippingAddress.phone,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Order</p>
          <h2 className="text-lg font-medium tracking-tight text-[#0A0A0A]">#{order.id.slice(0, 14)}</h2>
          <p className="text-sm text-[#737373] mt-0.5">{formatDate(order.createdAt)}</p>
          {order.scheduledFor && (
            <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-amber-600 mt-1">
              Scheduled · {formatScheduledTime(order.scheduledFor.toDate())}
            </p>
          )}
        </div>
        <Badge variant={orderStatusBadge(order.status)} className="flex-shrink-0">
          {orderStatusText(order)}
        </Badge>
      </div>

      {/* Status timeline */}
      <div className="border border-[#E5E5E5] bg-white px-4 py-5 rounded-lg">
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-4">Order Status</p>
        <StatusTimeline status={order.status} fulfillmentType={order.fulfillmentType} />
      </div>

      {/* Pending payment notice */}
      {order.status === 'pending_payment' && order.paymentMethod === 'bank_transfer' && (
        <div className="border border-amber-300 bg-amber-50 px-4 py-4 rounded-lg">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-amber-700 mb-1">Payment Pending</p>
          <p className="text-sm text-amber-800 leading-relaxed">
            Please transfer {formatCurrency(order.total)} to the vendor&apos;s bank account.
            Your order will be processed once payment is confirmed.
          </p>
        </div>
      )}

      {/* Items */}
      <div className="border border-[#E5E5E5] bg-white overflow-hidden rounded-lg">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Items</p>
        </div>
        <div className="divide-y divide-[#E5E5E5]">
          {order.items.map((item) => (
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
                {item.modifiers?.length ? (
                  <p className="text-[0.75rem] text-[#737373] truncate">{item.modifiers.map((m) => m.optionName).join(', ')}</p>
                ) : null}
                <p className="text-[0.75rem] text-[#737373] tnum">Qty {item.quantity} × {formatCurrency(item.price)}</p>
              </div>
              <p className="text-sm font-medium flex-shrink-0 tnum">{formatCurrency(item.price * item.quantity)}</p>
            </div>
          ))}
          <div className="px-4 sm:px-5 py-3 space-y-1.5 bg-[#F9F9F9]">
            <div className="flex justify-between text-[0.75rem] text-[#737373]">
              <span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[0.75rem] text-[#737373]">
              <span>Delivery</span><span>{formatCurrency(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between text-sm font-medium text-[#0A0A0A] pt-1 border-t border-[#E5E5E5]">
              <span>Total</span><span>{formatCurrency(order.total)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Delivery address */}
      <div className="border border-[#E5E5E5] bg-white rounded-lg">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Delivery Address</p>
        </div>
        <div className="px-4 sm:px-5 py-4 space-y-0.5">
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
          <div className="flex justify-between">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Method</p>
            <p className="text-sm text-[#0A0A0A]">
              {order.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online Payment'}
            </p>
          </div>
          <div className="flex justify-between">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Status</p>
            <Badge variant={orderStatusBadge(order.status)}>{orderStatusText(order)}</Badge>
          </div>
          {order.receiptUrl && (
            <a href={order.receiptUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors">
              View Receipt
            </a>
          )}
        </div>
      </div>

      {/* Return request */}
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
                className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black resize-none rounded-lg"
              />
              <div>
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1.5">WhatsApp Number <span className="font-normal normal-case tracking-normal">(optional, so the vendor can reach you directly)</span></p>
                <input
                  type="tel"
                  value={returnWhatsapp}
                  onChange={(e) => setReturnWhatsapp(e.target.value.replace(/[^\d+\s()-]/g, ''))}
                  placeholder="e.g. +2348012345678"
                  className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black rounded-lg"
                />
              </div>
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

      <Link
        href={`/${slug}`}
        className="inline-block text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors"
      >
        {order.fulfillmentType ? 'Back to Menu' : 'Continue Shopping'}
      </Link>
    </div>
  );
}

// ─── Lookup form ──────────────────────────────────────────────────────────────

function TrackForm({
  initialOrderId,
  onFound,
}: {
  initialOrderId: string;
  onFound: (order: Order, email: string) => void;
}) {
  const { store } = useStore();
  const [orderId, setOrderId] = useState(initialOrderId);
  const [email,   setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    if (!orderId.trim() || !email.trim()) { setError('Please enter both your Order ID and email.'); return; }

    setLoading(true);
    setError('');

    try {
      const order = await getOrder(store.id, orderId.trim());
      if (!order) { setError('Order not found. Please check the Order ID and try again.'); return; }
      if (order.customerEmail.toLowerCase() !== email.trim().toLowerCase()) {
        setError('The email address does not match the order. Please check and try again.');
        return;
      }
      onFound(order, email.trim());
    } catch {
      setError('Could not look up order. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleLookup} className="border border-[#E5E5E5] bg-white rounded-lg">
      <div className="px-6 py-5 border-b border-[#E5E5E5]">
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Track Your Order</p>
      </div>
      <div className="px-6 py-5 space-y-4">
        <p className="text-sm text-[#737373]">
          Enter the Order ID from your confirmation email and the email address you used at checkout.
        </p>
        <Input
          label="Order ID" required
          placeholder="e.g. GvgtZvEXQndo..."
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
        />
        <Input
          label="Email Address" required type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {error && <p className="text-[0.75rem] text-red-600">{error}</p>}
      </div>
      <div className="px-6 py-5 border-t border-[#E5E5E5]">
        <Button type="submit" loading={loading} className="w-full justify-center">
          Track Order
        </Button>
      </div>
    </form>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function TrackPageInner() {
  const params       = useParams();
  const slug         = params.slug as string;
  const searchParams = useSearchParams();
  const initialOrderId = searchParams.get('orderId') ?? '';
  const { store } = useStore();

  const [foundOrder, setFoundOrder] = useState<Order | null>(null);
  const [foundEmail, setFoundEmail] = useState('');

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Order Tracking</p>
        <h1 className="text-2xl font-medium tracking-tight text-[#0A0A0A]">Track Your Order</h1>
      </div>

      {!foundOrder ? (
        <TrackForm
          initialOrderId={initialOrderId}
          onFound={(order, email) => { setFoundOrder(order); setFoundEmail(email); }}
        />
      ) : (
        <>
          <button
            onClick={() => { setFoundOrder(null); setFoundEmail(''); }}
            className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors flex items-center gap-1.5"
          >
            Track another order
          </button>
          <OrderDetail
            order={foundOrder}
            slug={slug}
            customerEmail={foundEmail}
            storeId={store?.id ?? ''}
            vendorEmail={store?.vendorEmail ?? ''}
            storeName={store?.name ?? ''}
          />
        </>
      )}
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense>
      <TrackPageInner />
    </Suspense>
  );
}
