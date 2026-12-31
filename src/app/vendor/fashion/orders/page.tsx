'use client';
import Stats from '../../../../components/dash/Stats';
import ListBar, { matches } from '../../../../components/dash/ListBar';
import { IconCheck, IconChevronRight, IconClock, IconScissors, IconWallet } from '../../../../components/vendor/icons';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, getCustomOrders, updateCustomOrderStatus } from '../../../../lib/firestore';
import type { CustomOrder, CustomOrderStatus } from '../../../../lib/types';
import toast from 'react-hot-toast';
import Image from 'next/image';

const STATUS_LABELS: Record<CustomOrderStatus, string> = {
  pending:            'Pending Deposit',
  deposit_paid:       'Deposit Paid',
  in_progress:        'In Progress',
  ready_for_fitting:  'Ready for Fitting',
  alterations:        'Alterations',
  completed:          'Completed',
  balance_paid:       'Balance Paid',
  delivered:          'Delivered',
  cancelled:          'Cancelled',
};

const STATUS_COLORS: Record<CustomOrderStatus, string> = {
  pending:            'bg-warning/15 text-warning-strong',
  deposit_paid:       'bg-accent/15 text-accent-strong',
  in_progress:        'bg-accent/15 text-accent-strong',
  ready_for_fitting:  'bg-accent/15 text-accent-strong',
  alterations:        'bg-warning/15 text-warning-strong',
  completed:          'bg-success/15 text-success-strong',
  balance_paid:       'bg-success/15 text-success-strong',
  delivered:          'bg-success/25 text-success-strong',
  cancelled:          'bg-danger/15 text-danger-strong',
};

const STATUS_FLOW: CustomOrderStatus[] = [
  'pending', 'deposit_paid', 'in_progress', 'ready_for_fitting',
  'alterations', 'completed', 'balance_paid', 'delivered',
];

function formatDate(ts: any) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function CustomOrdersPage() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [orders, setOrders] = useState<CustomOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState('');
  const [updating, setUpdating] = useState('');
  const [statusFilter, setStatusFilter] = useState<CustomOrderStatus | 'all'>('all');
  const [query, setQuery] = useState('');
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setOrders(await getCustomOrders(s.id));
      setLoading(false);
    });
  }, [user]);

  async function handleStatusChange(order: CustomOrder, status: CustomOrderStatus) {
    setUpdating(order.id);
    try {
      const note = noteInputs[order.id] || undefined;
      await updateCustomOrderStatus(storeId, order.id, status, note);
      setOrders((prev) => prev.map((o) => o.id === order.id ? { ...o, status, designerNote: note ?? o.designerNote } : o));
      toast.success(`Status updated to "${STATUS_LABELS[status]}"`);
    } catch {
      toast.error('Failed to update status.');
    } finally {
      setUpdating('');
    }
  }

  const filtered = orders.filter((o) => (statusFilter === 'all' || o.status === statusFilter) && matches(query, o.customerName, o.styleName, o.fabricName));
  const count = (...statuses: CustomOrderStatus[]) => orders.filter((o) => statuses.includes(o.status)).length;
  const owed = orders.filter((o) => o.depositPaid && !['balance_paid', 'delivered', 'cancelled'].includes(o.status)).reduce((sum, o) => sum + o.totalPrice - o.depositAmount, 0);

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-4 w-full">
      <h1 className="kd-title">Custom Orders</h1>

      <Stats
        items={[
          { label: 'Waiting for deposit', value: count('pending'), sub: 'Not started yet', icon: <IconClock size={19} />, tone: 'amber' },
          { label: 'Being made', value: count('deposit_paid', 'in_progress', 'ready_for_fitting', 'alterations'), sub: 'On your table', icon: <IconScissors size={19} />, tone: 'blue' },
          { label: 'Finished', value: count('completed', 'balance_paid', 'delivered'), sub: `Of ${orders.length} orders`, icon: <IconCheck size={19} />, tone: 'green' },
          { label: 'Still to collect', value: `₦${owed.toLocaleString()}`, sub: 'After deposits', icon: <IconWallet size={19} />, tone: 'violet' },
        ]}
      />

      <ListBar
        label="Order status"
        tabs={(['all', ...STATUS_FLOW, 'cancelled'] as (CustomOrderStatus | 'all')[]).map((s) => ({
          id: s,
          label: s === 'all' ? 'All' : STATUS_LABELS[s],
          count: s === 'all' ? orders.length : count(s),
        }))}
        value={statusFilter}
        onPick={setStatusFilter}
        query={query}
        onQuery={setQuery}
        placeholder="Find an order"
      />

      {filtered.length === 0 ? (
        <div className="rounded-ui border border-dashed border-hairline px-6 py-10 text-center">
          <p className="mb-1 text-sm font-medium text-ink">No orders found</p>
          <p className="text-xs text-muted">Custom orders from your storefront will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const isExpanded = expanded === order.id;
            return (
              <div key={order.id} className="rounded-ui border border-hairline bg-page">
                {/* Summary row */}
                <button type="button" aria-expanded={isExpanded} className="kd-fold" onClick={() => setExpanded(isExpanded ? '' : order.id)}>
                  <i>{order.styleImageUrl ? <Image src={order.styleImageUrl} alt="" fill sizes="64px" /> : order.styleName.slice(0, 1)}</i>
                  <span><b>{order.styleName}</b><small>{order.customerName}, {order.fabricName}</small></span>
                  <span className="is-extra"><b>{formatDate(order.createdAt)}</b><small>Ordered</small></span>
                  <span className="is-sum">
                    <b>₦{order.totalPrice.toLocaleString()}</b>
                    <span className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium ${STATUS_COLORS[order.status]}`}>{STATUS_LABELS[order.status]}</span>
                  </span>
                  <IconChevronRight size={18} />
                </button>

                {isExpanded && (
                  <div className="kd-opened">
                    {/* Measurements */}
                    <div>
                      <p className="field-label mb-2">Measurements</p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {Object.entries(order.measurements).map(([key, val]) => (
                          <div key={key} className="rounded-ui bg-soft px-3 py-2">
                            <p className="field-label mb-0.5">{key}</p>
                            <p className="text-sm font-medium text-ink">{val}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Customer note */}
                    {order.customerNote && (
                      <div>
                        <p className="field-label mb-1">Customer Note</p>
                        <p className="text-sm italic text-ink">&ldquo;{order.customerNote}&rdquo;</p>
                      </div>
                    )}

                    {/* Payment summary */}
                    <div>
                      <p className="field-label mb-2">Payment</p>
                      <dl className="kd-sum">
                        <div><dt>Base</dt><dd>₦{order.basePrice.toLocaleString()}</dd></div>
                        {order.fabricExtra > 0 && <div><dt>Fabric extra</dt><dd>+₦{order.fabricExtra.toLocaleString()}</dd></div>}
                        <div>
                          <dt>Deposit</dt>
                          <dd className={order.depositPaid ? 'text-success-strong' : 'text-warning-strong'}>₦{order.depositAmount.toLocaleString()} {order.depositPaid ? '✓ Paid' : 'Unpaid'}</dd>
                        </div>
                        <div><dt>Total</dt><dd>₦{order.totalPrice.toLocaleString()}</dd></div>
                      </dl>
                    </div>

                    {/* Designer note */}
                    <div>
                      <label className="field-label mb-1.5 block text-ink">
                        Internal Note (optional)
                      </label>
                      <textarea
                        rows={2}
                        className="w-full resize-none rounded-ui border border-hairline bg-soft px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                        value={noteInputs[order.id] ?? order.designerNote ?? ''}
                        onChange={(e) => setNoteInputs((p) => ({ ...p, [order.id]: e.target.value }))}
                        placeholder="Private note for this order"
                      />
                    </div>

                    {/* Status update */}
                    {order.status !== 'delivered' && order.status !== 'cancelled' && (
                      <div>
                        <p className="field-label mb-2">Update Status</p>
                        <div className="flex flex-wrap gap-2">
                          {([...STATUS_FLOW, 'cancelled'] as CustomOrderStatus[])
                            .filter((s) => s !== order.status)
                            .map((s) => (
                              <button
                                key={s}
                                disabled={updating === order.id}
                                onClick={() => handleStatusChange(order, s)}
                                className="rounded-full border border-hairline px-3.5 py-1.5 text-[0.75rem] font-medium text-muted transition-colors hover:border-ink hover:text-ink disabled:opacity-40"
                              >
                                {updating === order.id ? '...' : STATUS_LABELS[s]}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Customer contact */}
                    <div className="flex items-center gap-4 border-t border-hairline pt-3 text-xs">
                      <a href={`mailto:${order.customerEmail}`} className="font-medium text-ink hover:underline">{order.customerEmail}</a>
                      {order.customerPhone && (
                        <a href={`tel:${order.customerPhone}`} className="text-muted hover:text-ink">{order.customerPhone}</a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
