'use client';

import { IconCheck, IconClock, IconTruck, IconWallet } from '../../../components/vendor/icons';
import ListBar, { matches } from '../../../components/dash/ListBar';
import Stats from '../../../components/dash/Stats';
import { useEffect, useState, Suspense } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore, updateOrderStatus, getProduct } from '../../../lib/firestore';

const LOW_STOCK_THRESHOLD = 3;
import type { Store, Order, OrderStatus } from '../../../lib/types';
import { TableSkeleton } from '../../../components/Skeleton';
import EmptyState from '../../../components/EmptyState';
import Badge, { orderStatusBadge } from '../../../components/Badge';
import Button from '../../../components/Button';
import { formatDate, formatCurrency } from '../../../lib/firestore';
import toast from 'react-hot-toast';
import { sendEmail } from '../../../lib/sendEmail';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useConfirm } from '../../../components/ConfirmProvider';
import { CallButton, Facts, MailButton, Steps, ViewHead } from '../../../components/dash/View';
import { restaurantStatusLabel, restaurantStatusFlow, formatScheduledTime } from '../../../lib/restaurant';

const STATUS_OPTIONS: OrderStatus[] = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];

function VendorOrdersContent() {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const searchParams = useSearchParams();
  const deepLinkId = searchParams.get('id');

  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [query, setQuery] = useState('');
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

  const filtered = orders.filter((o) => (filter === 'all' || o.status === filter)
    && matches(query, o.id, o.customerName, o.customerEmail, ...o.items.map((i) => i.productName)));

  // Any move other than the next step is confirmed first: the customer is emailed about it.
  async function pickStatus(order: Order, status: OrderStatus) {
    const label = isRestaurant ? restaurantStatusLabel(status, order.fulfillmentType) : status.replace('_', ' ');
    const ok = await confirmDialog({
      title: status === 'cancelled' ? 'Cancel this order?' : `Move to ${label}?`,
      message: status === 'pending_payment' ? 'The order goes back to waiting for payment.' : `${order.customerName} will get an email about it.`,
      confirmLabel: status === 'cancelled' ? 'Cancel order' : 'Move it',
      cancelLabel: status === 'cancelled' ? 'Keep order' : undefined,
      destructive: status === 'cancelled',
    });
    if (ok) await handleStatusChange(order.id, status);
  }

  if (selected) {
    const pickup = isRestaurant && selected.fulfillmentType === 'pickup';
    const flow = (isRestaurant ? ['pending_payment', ...restaurantStatusFlow(selected.fulfillmentType)] : STATUS_OPTIONS.filter((s) => s !== 'cancelled')) as OrderStatus[];
    const next = flow[flow.indexOf(selected.status) + 1];
    const awaitingTransfer = selected.paymentMethod === 'bank_transfer' && selected.status === 'pending_payment';
    const label = (s: OrderStatus) => (isRestaurant ? restaurantStatusLabel(s, selected.fulfillmentType) : s.replace('_', ' '));
    const to = selected.shippingAddress;
    const extras: [string, number][] = [
      ['Items', selected.subtotal],
      ['Delivery', selected.shippingFee],
      [selected.discountCode ? `Discount (${selected.discountCode})` : 'Discount', -(selected.discountAmount ?? 0)],
    ];

    return (
      <div className="space-y-4">
        <ViewHead
          back="Orders"
          onBack={() => setSelected(null)}
          eyebrow={`Order #${selected.id.slice(0, 10)}, ${formatDate(selected.createdAt)}`}
          title={selected.customerName}
          sub={selected.customerEmail}
          amount={{ label: 'Total', value: formatCurrency(selected.total) }}
          tags={<>
            <Badge variant={orderStatusBadge(selected.status)}>{statusText(selected)}</Badge>
            {isRestaurant && <Badge variant="neutral">{pickup ? 'Pickup' : 'Delivery'}</Badge>}
          </>}
        >
          <MailButton email={selected.customerEmail} subject={`Your order #${selected.id.slice(0, 10)}`} />
          <CallButton phone={to?.phone} />
        </ViewHead>

        {awaitingTransfer && (
          <section className="kd-card kd-transfer">
            {selected.receiptUrl && (
              <a href={selected.receiptUrl} target="_blank" rel="noopener noreferrer" aria-label="Open the receipt">
                <Image src={selected.receiptUrl} alt="Receipt" fill sizes="160px" />
              </a>
            )}
            <div>
              <h2>Check this bank transfer</h2>
              <p>
                {selected.receiptUrl
                  ? <>The customer sent a receipt for <b>{formatCurrency(selected.total)}</b>. Open it, make sure the money is in your account, then confirm.</>
                  : <>No receipt yet. Confirm only when <b>{formatCurrency(selected.total)}</b> is in your account.</>}
              </p>
              <Button onClick={() => confirmBankTransfer(selected)} loading={updatingId === selected.id}>
                Confirm Payment Received
              </Button>
            </div>
          </section>
        )}

        {selected.status === 'cancelled' ? (
          <div className="kd-notice is-bad">
            <p><b>This order was cancelled</b>You can open it again if that was a mistake.</p>
            <Button disabled={updatingId === selected.id} onClick={() => pickStatus(selected, 'processing')}>Open again</Button>
          </div>
        ) : (
          <Steps
            title="Progress"
            steps={flow.map((s) => ({ id: s, label: label(s) }))}
            current={selected.status}
            busy={updatingId === selected.id}
            onPick={(s) => pickStatus(selected, s as OrderStatus)}
          >
            {next && !awaitingTransfer && (
              <Button onClick={() => handleStatusChange(selected.id, next)} loading={updatingId === selected.id}>
                Mark as {label(next)}
              </Button>
            )}
            {selected.status !== 'delivered' && (
              <Button variant="destructive" disabled={updatingId === selected.id} onClick={() => pickStatus(selected, 'cancelled')}>Cancel order</Button>
            )}
          </Steps>
        )}

        <div className="kd-two">
          <section className="kd-card">
            <div className="kd-card-head"><h2>Items</h2><span className="text-muted">{selected.items.reduce((sum, item) => sum + item.quantity, 0)} in all</span></div>
            <ul className="kd-items">
              {selected.items.map((item, idx) => (
                <li key={`${item.productId}-${idx}`}>
                  <i>{item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="56px" />}</i>
                  <div>
                    <p><b>{item.productName}</b></p>
                    <p>{item.quantity} x {formatCurrency(item.price)}{item.variantLabel ? `, ${item.variantLabel}` : ''}</p>
                    {item.modifiers?.map((m, i) => (
                      <p key={i}>+ {m.optionName}{m.price > 0 ? ` (${formatCurrency(m.price)})` : ''}</p>
                    ))}
                    {item.note && <p>&ldquo;{item.note}&rdquo;</p>}
                  </div>
                  <b>{formatCurrency(item.price * item.quantity)}</b>
                </li>
              ))}
            </ul>
            <dl className="kd-sum">
              {extras.filter(([, n]) => n).map(([name, n]) => <div key={name}><dt>{name}</dt><dd>{formatCurrency(n)}</dd></div>)}
              <div><dt>Total</dt><dd>{formatCurrency(selected.total)}</dd></div>
            </dl>
          </section>

          <Facts
            title={pickup ? 'Pickup' : 'Delivery'}
            rows={[
              ['Name', to?.fullName],
              ['Phone', to?.phone],
              ['Address', pickup ? undefined : [to?.address, to?.city, to?.state, to?.postalCode, to?.country].filter(Boolean).join(', ')],
              ['Wanted for', isRestaurant ? scheduledText(selected) : undefined],
              ['Note', selected.orderNote],
              ['Paid by', selected.paymentMethod === 'bank_transfer' ? 'Bank transfer' : 'Online'],
              ['Reference', selected.paymentReference],
              ['Receipt', selected.receiptUrl && <a href={selected.receiptUrl} target="_blank" rel="noopener noreferrer" className="link-draw">Open</a>],
            ]}
          />
        </div>
      </div>
    );
  }

  const filterLabels: Array<'all' | OrderStatus> = isRestaurant
    ? ['all', 'pending_payment', 'paid', 'processing', 'ready', 'shipped', 'delivered', 'cancelled']
    : ['all', 'pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];

  const count = (...statuses: OrderStatus[]) => orders.filter((o) => statuses.includes(o.status)).length;
  const unpaid = count('pending_payment');
  const sales = orders.filter((o) => !['pending_payment', 'cancelled'].includes(o.status)).reduce((sum, o) => sum + o.total, 0);

  return (
    <div className="w-full space-y-4">
      <h1 className="kd-title">Orders</h1>

      <Stats
        items={[
          { label: 'Waiting for payment', value: unpaid, sub: unpaid ? 'Check these first' : 'Nothing waiting', icon: <IconClock size={19} />, tone: 'amber' },
          { label: 'To send out', value: count('paid', 'processing', 'ready'), sub: 'Paid, not sent yet', icon: <IconTruck size={19} />, tone: 'blue' },
          { label: 'Delivered', value: count('delivered'), sub: `Of ${orders.length} orders`, icon: <IconCheck size={19} />, tone: 'green' },
          { label: 'Sales', value: formatCurrency(sales).replace(/\.00$/, ''), sub: 'Paid orders only', icon: <IconWallet size={19} />, tone: 'violet' },
        ]}
      />

      <ListBar
        label="Order status"
        tabs={filterLabels.map((f) => ({
          id: f,
          label: isRestaurant && f !== 'all' ? restaurantStatusLabel(f) : f.replace('_', ' '),
          count: f === 'all' ? orders.length : count(f),
        }))}
        value={filter}
        onPick={setFilter}
        query={query}
        onQuery={setQuery}
        placeholder="Find an order"
      />

      {loading ? <TableSkeleton rows={5} /> : filtered.length === 0 ? (
        <div className="table-wrap ui-round"><EmptyState title={query ? 'No order matches that.' : 'No orders here yet.'} /></div>
      ) : (
        <section className="kd-card">
          <div className="kd-rows is-list">
            {filtered.map((o) => {
              const check = o.status === 'pending_payment' && o.paymentMethod === 'bank_transfer';
              return (
                <button type="button" key={o.id} onClick={() => setSelected(o)}>
                  <i>{o.items[0]?.imageUrl ? <Image src={o.items[0].imageUrl} alt="" fill sizes="56px" /> : o.customerName.slice(0, 1)}</i>
                  <span>
                    <b>{o.customerName}</b>
                    <small>{o.items[0]?.productName ?? 'Order'}{o.items.length > 1 ? ` and ${o.items.length - 1} more` : ''}</small>
                    {isRestaurant && scheduledText(o) && <small className="is-warn">For {scheduledText(o)}</small>}
                  </span>
                  <span className="is-extra">
                    <b>{formatDate(o.createdAt)}</b>
                    <small>#{o.id.slice(0, 8)}</small>
                  </span>
                  <span className="is-extra">
                    <b>{o.paymentMethod === 'bank_transfer' ? 'Bank transfer' : 'Online'}</b>
                    <small>{isRestaurant ? (o.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery') : 'Payment'}</small>
                  </span>
                  <span className="is-sum">
                    <b>{formatCurrency(o.total)}</b>
                    <Badge variant={orderStatusBadge(o.status)}>{statusText(o)}</Badge>
                  </span>
                  <em className={check ? 'is-main' : undefined}>{check ? 'Check' : 'View'}</em>
                </button>
              );
            })}
          </div>
        </section>
      )}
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
