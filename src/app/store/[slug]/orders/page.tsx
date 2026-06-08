'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../../context/AuthContext';
import { useStore } from '../layout';
import { getOrdersForCustomerInStore } from '../../../../lib/firestore';
import type { Order } from '../../../../lib/types';
import Badge, { orderStatusBadge } from '../../../../components/Badge';
import { formatDate, formatCurrency } from '../../../../lib/firestore';
import Link from 'next/link';
import Image from 'next/image';

// ─── Order detail view ────────────────────────────────────────────────────────

function OrderDetail({ order, onBack }: { order: Order; onBack: () => void }) {
  // Filter out empty address lines (simplified checkout only stores address + phone)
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

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-8 space-y-5">
      <button onClick={onBack}
        className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors flex items-center gap-1.5">
        ← Back to Orders
      </button>

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Order</p>
          <h2 className="text-lg font-bold tracking-tighter text-[#0A0A0A] truncate">#{order.id.slice(0, 14)}</h2>
          <p className="text-sm text-[#737373] mt-0.5">{formatDate(order.createdAt)}</p>
        </div>
        <Badge variant={orderStatusBadge(order.status)} className="flex-shrink-0">
          {order.status.replace('_', ' ')}
        </Badge>
      </div>

      {/* Pending bank transfer notice */}
      {order.status === 'pending_payment' && order.paymentMethod === 'bank_transfer' && (
        <div className="border border-amber-300 bg-amber-50 px-4 py-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700 mb-1">Payment Pending</p>
          <p className="text-sm text-amber-800 leading-relaxed">
            Please transfer {formatCurrency(order.total)} to your vendor&apos;s bank account and upload your receipt.
            Your order will be processed once confirmed.
          </p>
        </div>
      )}

      {/* Items */}
      <div className="border border-[#E5E5E5] bg-white overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Items</p>
        </div>
        <div className="divide-y divide-[#E5E5E5]">
          {order.items.map((item) => (
            <div key={item.productId} className="px-4 sm:px-5 py-3 flex items-center gap-3">
              {item.imageUrl ? (
                <div className="relative w-11 h-11 border border-[#E5E5E5] flex-shrink-0">
                  <Image src={item.imageUrl} alt={item.productName} fill className="object-cover" />
                </div>
              ) : (
                <div className="w-11 h-11 border border-[#E5E5E5] bg-[#F5F5F5] flex-shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[#0A0A0A] truncate">{item.productName}</p>
                <p className="text-[11px] text-[#737373]">Qty {item.quantity} × {formatCurrency(item.price)}</p>
              </div>
              <p className="text-sm font-bold flex-shrink-0">{formatCurrency(item.price * item.quantity)}</p>
            </div>
          ))}
          <div className="px-4 sm:px-5 py-3 flex justify-between bg-[#F9F9F9]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Total</p>
            <p className="text-sm font-bold">{formatCurrency(order.total)}</p>
          </div>
        </div>
      </div>

      {/* Shipping address */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Delivery Address</p>
        </div>
        <div className="px-4 sm:px-5 py-4 space-y-1">
          {addressLines.map((line, i) => (
            <p key={i} className="text-sm text-[#737373]">{line}</p>
          ))}
        </div>
      </div>

      {/* Payment */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Payment</p>
        </div>
        <div className="px-4 sm:px-5 py-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Method</p>
            <p className="text-sm text-[#0A0A0A]">
              {order.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online Payment'}
            </p>
          </div>
          <div className="flex items-center justify-between gap-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Status</p>
            <Badge variant={orderStatusBadge(order.status)}>{order.status.replace('_', ' ')}</Badge>
          </div>
          {order.receiptUrl && (
            <a href={order.receiptUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors mt-1">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              View Receipt
            </a>
          )}
        </div>
      </div>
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

  const [orders, setOrders]   = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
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

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-12 flex items-center justify-center">
        <span className="w-5 h-5 border-2 border-[#0A0A0A] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (selected) {
    return <OrderDetail order={selected} onBack={() => setSelected(null)} />;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Customer Portal</p>
        <h1 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">My Orders</h1>
      </div>

      {orders.length === 0 ? (
        <div className="border border-[#E5E5E5] bg-white px-6 py-16 text-center">
          <p className="text-sm text-[#737373] mb-6">You haven&apos;t placed any orders yet.</p>
          <Link href={`/store/${slug}`}
            className="bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
          {orders.map((order) => (
            <div key={order.id} onClick={() => setSelected(order)}
              className="px-4 sm:px-5 py-4 flex items-start justify-between gap-3 hover:bg-[#F9F9F9] cursor-pointer transition-colors">
              {/* Left */}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#0A0A0A] truncate">#{order.id.slice(0, 12)}</p>
                <p className="text-[11px] text-[#737373] mt-0.5">
                  {formatDate(order.createdAt)} · {order.items.length} item{order.items.length !== 1 ? 's' : ''}
                </p>
              </div>
              {/* Right */}
              <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                <p className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(order.total)}</p>
                <Badge variant={orderStatusBadge(order.status)}>
                  {order.status.replace('_', ' ')}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
