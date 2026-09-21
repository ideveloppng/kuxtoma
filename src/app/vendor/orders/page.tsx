'use client';

import { useEffect, useState, Suspense } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore, updateOrderStatus, getProduct } from '../../../lib/firestore';

const LOW_STOCK_THRESHOLD = 3;
import type { Store, Order, OrderStatus } from '../../../lib/types';
import Table from '../../../components/Table';
import Badge, { orderStatusBadge } from '../../../components/Badge';
import Button from '../../../components/Button';
import { formatDate, formatCurrency } from '../../../lib/firestore';
import toast from 'react-hot-toast';
import { sendEmail } from '../../../lib/sendEmail';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import BackButton from '../../../components/vendor/BackButton';
import { restaurantStatusLabel, restaurantStatusFlow, formatScheduledTime } from '../../../lib/restaurant';

const STATUS_OPTIONS: OrderStatus[] = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];

function VendorOrdersContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const deepLinkId = searchParams.get('id');

  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const isRestaurant = store?.storeType === 'restaurant';

  // Wording differs for food (Preparing / Ready for pickup / Out for delivery).
  function statusText(o: Pick<Order, 'status' | 'fulfillmentType'>) {
    return isRestaurant ? restaurantStatusLabel(o.status, o.fulfillmentType) : o.status.replace('_', ' ');
  }
  function scheduledText(o: Order) {
    return o.scheduledFor ? formatScheduledTime(o.scheduledFor.toDate(), store?.restaurant?.timezone) : null;
  }

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) {
        const loaded = await getOrdersForStore(s.id);
        setOrders(loaded);
        if (deepLinkId) {
          const match = loaded.find((o) => o.id === deepLinkId);
          if (match) setSelected(match);
        }
      }
      setLoading(false);
    });
  }, [user, deepLinkId]);

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    setUpdatingId(orderId);
    const order0 = orders.find((o) => o.id === orderId);
    try {
      await updateOrderStatus(store!.id, orderId, status);
      setOrders((prev) => prev.map((o) => o.id === orderId ? { ...o, status } : o));
      if (selected?.id === orderId) setSelected((prev) => prev ? { ...prev, status } : null);
      toast.success(`Order marked as ${isRestaurant ? restaurantStatusLabel(status, order0?.fulfillmentType) : status.replace('_', ' ')}`);
      const order = orders.find((o) => o.id === orderId);
      // Notify customer of status change (skip pending_payment which has its own flow)
      if (status !== 'pending_payment' && order) {
        sendEmail('order_status_update', {
          customerEmail: order.customerEmail,
          customerName: order.customerName,
          storeName: store!.name,
          storeSlug: store!.slug,
          orderId,
          status,
          total: order.total,
          ...(isRestaurant ? { fulfillmentType: order.fulfillmentType ?? 'delivery' } : {}),
        });
      }
      // Check current stock for low-stock alerts when order enters processing.
      // Stock was already decremented atomically at checkout — do NOT decrement again.
      if (status === 'processing' && order && !isRestaurant) {
        order.items.forEach((item) => {
          getProduct(store!.id, item.productId)
            .then((product) => {
              if (!product) return;
              const currentStock = item.variantId && product.variants?.length
                ? (product.variants.find((v) => v.id === item.variantId)?.stock ?? product.stock)
                : product.stock;
              if (currentStock > 0 && currentStock <= LOW_STOCK_THRESHOLD) {
                sendEmail('vendor_low_stock', {
                  vendorEmail: store!.vendorEmail,
                  vendorName: store!.name,
                  storeName: store!.name,
                  productName: item.productName + (item.variantLabel ? ` (${item.variantLabel})` : ''),
                  stock: currentStock,
                });
              }
            })
            .catch(() => {});
        });
      }
    } catch {
      toast.error('Update failed');
    } finally {
      setUpdatingId(null);
    }
  }

  async function confirmBankTransfer(order: Order) {
    setUpdatingId(order.id);
    try {
      await updateOrderStatus(store!.id, order.id, 'paid', {
        bankVerifiedAt: new Date(),
        bankVerifiedBy: user?.uid,
      });
      setOrders((prev) => prev.map((o) => o.id === order.id ? { ...o, status: 'paid' } : o));
      if (selected?.id === order.id) setSelected((prev) => prev ? { ...prev, status: 'paid' } : null);
      toast.success('Bank transfer confirmed — order marked as Paid');
      sendEmail('order_status_update', {
        customerEmail: order.customerEmail,
        customerName: order.customerName,
        storeName: store!.name,
        storeSlug: store!.slug,
        orderId: order.id,
        status: 'paid',
        total: order.total,
        ...(isRestaurant ? { fulfillmentType: order.fulfillmentType ?? 'delivery' } : {}),
      });
    } catch {
      toast.error('Confirmation failed');
    } finally {
      setUpdatingId(null);
    }
  }

  const filtered = filter === 'all' ? orders : orders.filter((o) => o.status === filter);

  if (selected) {
    return (
      <div className="max-w-3xl space-y-6">
        <BackButton label="Back to Orders" onClick={() => setSelected(null)} />

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">
              Order #{selected.id.slice(0, 10)}
            </p>
            <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{selected.customerName}</h2>
            <p className="text-sm text-[#737373]">{selected.customerEmail}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isRestaurant && <Badge variant="neutral">{selected.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'}</Badge>}
            <Badge variant={orderStatusBadge(selected.status)}>{statusText(selected)}</Badge>
          </div>
        </div>

        {isRestaurant && (scheduledText(selected) || selected.orderNote) && (
          <div className="border border-[#E5E5E5] bg-white px-5 py-4 space-y-2">
            {scheduledText(selected) && (
              <p className="text-sm text-[#0A0A0A]">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mr-2">Scheduled for</span>
                <strong>{scheduledText(selected)}</strong>
              </p>
            )}
            {selected.orderNote && (
              <p className="text-sm text-[#0A0A0A]">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mr-2">Customer note</span>
                {selected.orderNote}
              </p>
            )}
          </div>
        )}

        {/* Bank transfer verification panel */}
        {selected.paymentMethod === 'bank_transfer' && selected.status === 'pending_payment' && (
          <div className="border border-amber-400 bg-amber-50">
            <div className="px-5 py-4 border-b border-amber-400">
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700">
                Bank Transfer Pending Verification
              </p>
            </div>
            <div className="px-5 py-5 space-y-4">
              <p className="text-sm text-amber-800">
                The customer has submitted a payment for this order via bank transfer. Review the receipt below and confirm when you have verified the funds in your account.
              </p>
              {selected.receiptUrl ? (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Receipt</p>
                  <a href={selected.receiptUrl} target="_blank" rel="noopener noreferrer" className="inline-block">
                    <div className="relative w-40 h-52 border border-amber-300 overflow-hidden">
                      <Image src={selected.receiptUrl} alt="Receipt" fill className="object-cover" />
                    </div>
                    <p className="text-[11px] text-amber-700 mt-1">Click to view full size</p>
                  </a>
                </div>
              ) : (
                <p className="text-sm text-amber-700 italic">No receipt uploaded yet.</p>
              )}
              <Button
                onClick={() => confirmBankTransfer(selected)}
                loading={updatingId === selected.id}
              >
                Confirm Payment Received
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Order Items */}
          <div className="border border-[#E5E5E5] bg-white sm:col-span-2">
            <div className="px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Items</p>
            </div>
            <div className="divide-y divide-[#E5E5E5]">
              {selected.items.map((item, idx) => (
                <div key={`${item.productId}-${idx}`} className="px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {item.imageUrl ? (
                      <div className="relative w-10 h-10 border border-[#E5E5E5]">
                        <Image src={item.imageUrl} alt={item.productName} fill className="object-cover" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 border border-[#E5E5E5] bg-[#F5F5F5]" />
                    )}
                    <div>
                      <p className="text-sm font-bold text-[#0A0A0A]">{item.productName}</p>
                      <p className="text-[11px] text-[#737373]">Qty: {item.quantity}</p>
                      {item.modifiers?.map((m, i) => (
                        <p key={i} className="text-[11px] text-[#737373]">
                          + {m.optionName}{m.price > 0 ? ` (${formatCurrency(m.price)})` : ''}
                        </p>
                      ))}
                      {item.note && <p className="text-[11px] text-[#737373] italic">&ldquo;{item.note}&rdquo;</p>}
                    </div>
                  </div>
                  <p className="text-sm font-bold">{formatCurrency(item.price * item.quantity)}</p>
                </div>
              ))}
              <div className="px-5 py-3 flex items-center justify-between bg-[#F5F5F5]">
                <p className="text-sm font-bold text-[#0A0A0A]">Total</p>
                <p className="text-sm font-bold">{formatCurrency(selected.total)}</p>
              </div>
            </div>
          </div>

          {/* Shipping */}
          <div className="border border-[#E5E5E5] bg-white">
            <div className="px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                {isRestaurant && selected.fulfillmentType === 'pickup' ? 'Pickup — Customer' : isRestaurant ? 'Delivery Address' : 'Shipping Address'}
              </p>
            </div>
            <div className="px-5 py-4 space-y-1">
              {(isRestaurant && selected.fulfillmentType === 'pickup'
                ? [selected.shippingAddress.fullName, selected.shippingAddress.phone]
                : [
                    selected.shippingAddress.fullName,
                    selected.shippingAddress.address,
                    `${selected.shippingAddress.city}, ${selected.shippingAddress.state}`,
                    selected.shippingAddress.postalCode,
                    selected.shippingAddress.country,
                    selected.shippingAddress.phone,
                  ]
              ).map((line, i) => (
                <p key={i} className="text-sm text-[#737373]">{line}</p>
              ))}
            </div>
          </div>

          {/* Update Status */}
          <div className="border border-[#E5E5E5] bg-white">
            <div className="px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Update Status</p>
            </div>
            <div className="px-5 py-4 space-y-2">
              {(isRestaurant
                ? ['pending_payment', ...restaurantStatusFlow(selected.fulfillmentType), 'cancelled'] as OrderStatus[]
                : STATUS_OPTIONS
              ).map((s) => (
                <button
                  key={s}
                  onClick={() => handleStatusChange(selected.id, s)}
                  disabled={selected.status === s || updatingId === selected.id}
                  className={`w-full text-left px-3 py-2 text-[11px] font-bold uppercase tracking-widest border transition-colors disabled:opacity-40 ${
                    selected.status === s
                      ? 'bg-accent text-white border-accent'
                      : 'border-[#E5E5E5] text-[#737373] hover:border-accent hover:text-[#0A0A0A]'
                  }`}
                >
                  {isRestaurant ? restaurantStatusLabel(s, selected.fulfillmentType) : s.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const columns = [
    {
      key: 'id',
      header: 'Order ID',
      hideOnMobile: true,
      render: (o: Order) => <span className="text-[11px] font-mono text-[#737373]">{o.id.slice(0, 10)}...</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (o: Order) => (
        <div>
          <p className="font-bold text-[#0A0A0A]">{o.customerName}</p>
          <p className="text-[11px] text-[#737373]">
            {o.items.length} item(s)
            {isRestaurant && ` · ${o.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'}`}
          </p>
          {isRestaurant && scheduledText(o) && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600">Scheduled · {scheduledText(o)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'method',
      header: 'Payment',
      hideOnMobile: true,
      render: (o: Order) => (
        <Badge variant="neutral">{o.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online'}</Badge>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      render: (o: Order) => <span className="font-bold">{formatCurrency(o.total)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (o: Order) => <Badge variant={orderStatusBadge(o.status)}>{statusText(o)}</Badge>,
    },
    {
      key: 'date',
      header: 'Date',
      hideOnMobile: true,
      render: (o: Order) => <span className="text-[#737373]">{formatDate(o.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      render: (o: Order) => (
        <Button size="sm" variant="secondary" onClick={() => setSelected(o)}>View</Button>
      ),
    },
  ];

  const filterLabels: Array<'all' | OrderStatus> = isRestaurant
    ? ['all', 'pending_payment', 'paid', 'processing', 'ready', 'shipped', 'delivered', 'cancelled']
    : ['all', 'pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Orders</h2>
      </div>

      <div className="flex items-center gap-0 border border-[#E5E5E5] bg-white overflow-x-auto w-full sm:w-fit">
        {filterLabels.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`whitespace-nowrap flex-shrink-0 px-2.5 py-2 sm:px-4 sm:py-2.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 transition-colors ${
              filter === f ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {isRestaurant && f !== 'all' ? restaurantStatusLabel(f) : f.replace('_', ' ')}
          </button>
        ))}
      </div>

      <Table columns={columns} data={filtered} loading={loading} emptyMessage="No orders found." size="relaxed" />
    </div>
  );
}

export default function VendorOrdersPage() {
  return (
    <Suspense>
      <VendorOrdersContent />
    </Suspense>
  );
}
