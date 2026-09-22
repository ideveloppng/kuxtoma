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
      <div className="w-full max-w-4xl space-y-6">
        <BackButton label="Back to Orders" onClick={() => setSelected(null)} />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="field-label mb-1">
              Order #{selected.id.slice(0, 10)}
            </p>
            <h2 className="text-2xl font-medium tracking-tight text-ink">{selected.customerName}</h2>
            <p className="text-sm text-muted">{selected.customerEmail}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isRestaurant && <Badge variant="neutral">{selected.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'}</Badge>}
            <Badge variant={orderStatusBadge(selected.status)}>{statusText(selected)}</Badge>
          </div>
        </div>

        {isRestaurant && (scheduledText(selected) || selected.orderNote) && (
          <div className="space-y-2 rounded-ui border border-hairline bg-page px-5 py-4">
            {scheduledText(selected) && (
              <p className="text-sm text-ink">
                <span className="field-label mr-2">Scheduled for</span>
                <strong className="font-medium">{scheduledText(selected)}</strong>
              </p>
            )}
            {selected.orderNote && (
              <p className="text-sm text-ink">
                <span className="field-label mr-2">Customer note</span>
                {selected.orderNote}
              </p>
            )}
          </div>
        )}

        {/* Bank transfer verification panel */}
        {selected.paymentMethod === 'bank_transfer' && selected.status === 'pending_payment' && (
          <div className="rounded-ui border border-warning/60 bg-warning/10">
            <div className="border-b border-warning/60 px-5 py-4">
              <p className="field-label text-warning-strong">
                Bank Transfer Pending Verification
              </p>
            </div>
            <div className="space-y-4 px-5 py-5">
              <p className="text-sm text-warning-strong">
                The customer has submitted a payment for this order via bank transfer. Review the receipt below and confirm when you have verified the funds in your account.
              </p>
              {selected.receiptUrl ? (
                <div>
                  <p className="field-label mb-2">Receipt</p>
                  <a href={selected.receiptUrl} target="_blank" rel="noopener noreferrer" className="inline-block">
                    <div className="relative h-52 w-40 overflow-hidden rounded-ui border border-warning/45">
                      <Image src={selected.receiptUrl} alt="Receipt" fill className="object-cover" />
                    </div>
                    <p className="mt-1 text-[0.8125rem] text-warning-strong">Click to view full size</p>
                  </a>
                </div>
              ) : (
                <p className="text-sm italic text-warning-strong">No receipt uploaded yet.</p>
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
          <div className="rounded-ui border border-hairline bg-page sm:col-span-2">
            <div className="border-b border-hairline px-5 py-4">
              <p className="field-label text-ink">Items</p>
            </div>
            <div className="divide-y divide-hairline">
              {selected.items.map((item, idx) => (
                <div key={`${item.productId}-${idx}`} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    {item.imageUrl ? (
                      <div className="relative h-10 w-10 overflow-hidden rounded-ui border border-hairline">
                        <Image src={item.imageUrl} alt={item.productName} fill className="object-cover" />
                      </div>
                    ) : (
                      <div className="h-10 w-10 rounded-ui border border-hairline bg-soft" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-ink">{item.productName}</p>
                      <p className="text-[0.8125rem] text-muted">Qty: {item.quantity}</p>
                      {item.modifiers?.map((m, i) => (
                        <p key={i} className="text-[0.8125rem] text-muted">
                          + {m.optionName}{m.price > 0 ? ` (${formatCurrency(m.price)})` : ''}
                        </p>
                      ))}
                      {item.note && <p className="text-[0.8125rem] italic text-muted">&ldquo;{item.note}&rdquo;</p>}
                    </div>
                  </div>
                  <p className="text-sm font-medium tnum">{formatCurrency(item.price * item.quantity)}</p>
                </div>
              ))}
              <div className="flex items-center justify-between bg-soft px-5 py-3">
                <p className="text-sm font-medium text-ink">Total</p>
                <p className="text-sm font-medium tnum">{formatCurrency(selected.total)}</p>
              </div>
            </div>
          </div>

          {/* Shipping */}
          <div className="rounded-ui border border-hairline bg-page">
            <div className="border-b border-hairline px-5 py-4">
              <p className="field-label text-ink">
                {isRestaurant && selected.fulfillmentType === 'pickup' ? 'Pickup, Customer' : isRestaurant ? 'Delivery Address' : 'Shipping Address'}
              </p>
            </div>
            <div className="space-y-1 px-5 py-4">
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
                <p key={i} className="text-sm text-muted">{line}</p>
              ))}
            </div>
          </div>

          {/* Update Status */}
          <div className="rounded-ui border border-hairline bg-page">
            <div className="border-b border-hairline px-5 py-4">
              <p className="field-label text-ink">Update Status</p>
            </div>
            <div className="space-y-2 px-5 py-4">
              {(isRestaurant
                ? ['pending_payment', ...restaurantStatusFlow(selected.fulfillmentType), 'cancelled'] as OrderStatus[]
                : STATUS_OPTIONS
              ).map((s) => (
                <button
                  key={s}
                  onClick={() => handleStatusChange(selected.id, s)}
                  disabled={selected.status === s || updatingId === selected.id}
                  className={`w-full rounded-full border px-3.5 py-2 text-left text-[0.8125rem] font-medium capitalize transition-colors disabled:opacity-40 ${
                    selected.status === s
                      ? 'border-ink bg-ink text-page'
                      : 'border-hairline text-muted hover:border-ink hover:text-ink'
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
      render: (o: Order) => <span className="font-mono text-[0.8125rem] text-muted">{o.id.slice(0, 10)}...</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (o: Order) => (
        <div>
          <p className="font-medium text-ink">{o.customerName}</p>
          <p className="text-[0.8125rem] text-muted">
            {o.items.length} item(s)
            {isRestaurant && ` · ${o.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'}`}
          </p>
          {isRestaurant && scheduledText(o) && (
            <p className="field-label text-warning-strong">Scheduled, {scheduledText(o)}</p>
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
      render: (o: Order) => <span className="font-medium tnum">{formatCurrency(o.total)}</span>,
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
      render: (o: Order) => <span className="text-muted">{formatDate(o.createdAt)}</span>,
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
    <div className="w-full space-y-6">
      <div>
        <p className="field-label mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Orders</h2>
      </div>

      <div className="ui-round -mx-4 w-[calc(100%+2rem)] overflow-x-auto scrollbar-hide px-4 sm:mx-0 sm:w-fit sm:px-0">
        <div role="tablist" aria-label="Order status" className="flex w-max gap-2">
          {filterLabels.map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`flex-shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-[0.75rem] font-medium capitalize transition-colors ${
                filter === f ? 'border-ink bg-ink text-page' : 'border-hairline bg-page text-muted hover:border-ink hover:text-ink'
              }`}
            >
              {isRestaurant && f !== 'all' ? restaurantStatusLabel(f) : f.replace('_', ' ')}
            </button>
          ))}
        </div>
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
