'use client';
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
  ready_for_fitting:  'bg-cyan-100 text-cyan-700',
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

  const filtered = statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter);

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Fashion</p>
        <h2 className="text-2xl font-bold tracking-tighter text-ink">Custom Orders</h2>
      </div>

      {/* Status filter */}
      <div className="flex flex-wrap gap-2">
        {(['all', ...STATUS_FLOW, 'cancelled'] as (CustomOrderStatus | 'all')[]).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest border transition-colors ${
              statusFilter === s ? 'bg-ink text-page border-ink' : 'border-hairline text-muted hover:border-ink hover:text-ink'
            }`}
          >
            {s === 'all' ? 'All' : STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="border border-dashed border-hairline px-6 py-10 text-center">
          <p className="text-sm font-bold text-ink mb-1">No orders found</p>
          <p className="text-xs text-muted">Custom orders from your storefront will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const isExpanded = expanded === order.id;
            return (
              <div key={order.id} className="border border-hairline bg-page">
                {/* Summary row */}
                <button
                  className="w-full text-left px-4 py-4 flex items-start gap-4 hover:bg-soft transition-colors"
                  onClick={() => setExpanded(isExpanded ? '' : order.id)}
                >
                  {order.styleImageUrl ? (
                    <div className="relative w-12 h-12 flex-shrink-0 border border-hairline">
                      <Image src={order.styleImageUrl} alt={order.styleName} fill className="object-cover" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 flex-shrink-0 bg-soft border border-hairline" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="text-sm font-bold text-ink">{order.styleName}</p>
                      <span className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest ${STATUS_COLORS[order.status]}`}>
                        {STATUS_LABELS[order.status]}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      {order.customerName} · {order.fabricName} · ₦{order.totalPrice.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-muted mt-0.5">{formatDate(order.createdAt)}</p>
                  </div>
                  <svg
                    width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    className={`flex-shrink-0 mt-1 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  >
                    <polyline points="6 9 12 15 18 9"/>
                  </svg>
                </button>

                {isExpanded && (
                  <div className="border-t border-hairline px-4 py-4 space-y-4">
                    {/* Measurements */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-2">Measurements</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {Object.entries(order.measurements).map(([key, val]) => (
                          <div key={key} className="bg-soft px-3 py-2">
                            <p className="text-[9px] text-muted uppercase tracking-widest mb-0.5">{key}</p>
                            <p className="text-sm font-bold text-ink">{val}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Customer note */}
                    {order.customerNote && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Customer Note</p>
                        <p className="text-sm text-ink italic">&ldquo;{order.customerNote}&rdquo;</p>
                      </div>
                    )}

                    {/* Payment summary */}
                    <div className="flex flex-wrap gap-4 text-xs">
                      <div>
                        <p className="text-muted mb-0.5">Base</p>
                        <p className="font-bold">₦{order.basePrice.toLocaleString()}</p>
                      </div>
                      {order.fabricExtra > 0 && (
                        <div>
                          <p className="text-muted mb-0.5">Fabric extra</p>
                          <p className="font-bold">+₦{order.fabricExtra.toLocaleString()}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-muted mb-0.5">Total</p>
                        <p className="font-bold">₦{order.totalPrice.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-muted mb-0.5">Deposit</p>
                        <p className={`font-bold ${order.depositPaid ? 'text-success-strong' : 'text-warning-strong'}`}>
                          ₦{order.depositAmount.toLocaleString()} {order.depositPaid ? '✓ Paid' : '— Unpaid'}
                        </p>
                      </div>
                    </div>

                    {/* Designer note */}
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-widest text-ink block mb-1.5">
                        Internal Note (optional)
                      </label>
                      <textarea
                        rows={2}
                        className="w-full border border-hairline px-3 py-2 text-sm bg-soft text-ink focus:outline-none focus:border-ink resize-none"
                        value={noteInputs[order.id] ?? order.designerNote ?? ''}
                        onChange={(e) => setNoteInputs((p) => ({ ...p, [order.id]: e.target.value }))}
                        placeholder="Private note for this order..."
                      />
                    </div>

                    {/* Status update */}
                    {order.status !== 'delivered' && order.status !== 'cancelled' && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-2">Update Status</p>
                        <div className="flex flex-wrap gap-2">
                          {([...STATUS_FLOW, 'cancelled'] as CustomOrderStatus[])
                            .filter((s) => s !== order.status)
                            .map((s) => (
                              <button
                                key={s}
                                disabled={updating === order.id}
                                onClick={() => handleStatusChange(order, s)}
                                className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest border border-hairline text-muted hover:border-ink hover:text-ink transition-colors disabled:opacity-40"
                              >
                                {updating === order.id ? '...' : STATUS_LABELS[s]}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Customer contact */}
                    <div className="flex items-center gap-4 text-xs border-t border-hairline pt-3">
                      <a href={`mailto:${order.customerEmail}`} className="font-bold text-ink hover:underline">{order.customerEmail}</a>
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
