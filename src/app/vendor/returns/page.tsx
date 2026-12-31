'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getReturnRequestsForStore, updateReturnRequest } from '../../../lib/firestore';
import type { Store, ReturnRequest } from '../../../lib/types';
import Badge from '../../../components/Badge';
import Button from '../../../components/Button';
import { formatDate } from '../../../lib/firestore';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Facts, ViewHead } from '../../../components/dash/View';
import { toWhatsAppNumber } from '@/lib/whatsapp';

type Filter = 'all' | 'open' | 'resolved';

function statusBadge(status: ReturnRequest['status']): 'warning' | 'active' {
  return status === 'open' ? 'warning' : 'active';
}

function ReturnDetail({
  request,
  onBack,
  onResolved,
}: {
  request: ReturnRequest;
  onBack: () => void;
  onResolved: (id: string) => void;
}) {
  const [resolving, setResolving] = useState(false);

  async function handleResolve() {
    setResolving(true);
    try {
      await updateReturnRequest(request.id, { status: 'resolved' });
      onResolved(request.id);
      toast.success('Return marked as resolved');
    } catch {
      toast.error('Failed to update. Please try again.');
    } finally {
      setResolving(false);
    }
  }

  return (
    <div className="space-y-4">
      <ViewHead
        back="Returns"
        onBack={onBack}
        eyebrow={`Return request, ${formatDate(request.createdAt)}`}
        title={request.customerName}
        sub={`Order #${request.orderId.slice(0, 12)}`}
        tags={<Badge variant={statusBadge(request.status)}>{request.status}</Badge>}
      >
        {request.status === 'open' && <Button onClick={handleResolve} loading={resolving}>Mark as Resolved</Button>}
        <a
          href={`mailto:${request.customerEmail}?subject=Return Request, Order %23${request.orderId.slice(0, 8)}&body=Hi ${encodeURIComponent(request.customerName)},%0A%0AThank you for reaching out about your return request.`}
          className="btn btn-secondary btn-md"
        >
          <span className="btn-label">Email</span>
        </a>
        {request.customerWhatsapp && (
          <a
            href={`https://wa.me/${toWhatsAppNumber(request.customerWhatsapp)}?text=${encodeURIComponent(`Hi ${request.customerName}, regarding your return request for order #${request.orderId.slice(0, 8)}.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-md"
          >
            <span className="btn-label">WhatsApp</span>
          </a>
        )}
        <Link href={`/vendor/orders?id=${request.orderId}`} className="btn btn-secondary btn-md"><span className="btn-label">See the order</span></Link>
      </ViewHead>

      <div className="kd-two">
        <section className="kd-card">
          <div className="kd-card-head"><h2>Why they want to return it</h2></div>
          <p className="kd-quote">{request.reason}</p>
        </section>
        <Facts title="Customer" rows={[['Name', request.customerName], ['Email', request.customerEmail], ['WhatsApp', request.customerWhatsapp]]} />
      </div>
    </div>
  );
}

export default function VendorReturnsPage() {
  const { user } = useAuth();

  const [store, setStore]       = useState<Store | null>(null);
  const [requests, setRequests] = useState<ReturnRequest[]>([]);
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState<ReturnRequest | null>(null);
  const [filter, setFilter]     = useState<Filter>('all');

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) {
        const data = await getReturnRequestsForStore(s.id);
        setRequests(data);
      }
      setLoading(false);
    });
  }, [user]);

  function handleResolved(id: string) {
    setRequests((prev) => prev.map((r) => r.id === id ? { ...r, status: 'resolved' } : r));
    setSelected((prev) => prev?.id === id ? { ...prev, status: 'resolved' } : prev);
  }

  const filtered = filter === 'all' ? requests : requests.filter((r) => r.status === filter);
  const openCount = requests.filter((r) => r.status === 'open').length;

  if (selected) {
    return (
      <ReturnDetail
        request={selected}
        onBack={() => setSelected(null)}
        onResolved={handleResolved}
      />
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="kd-title">Return Requests</h1>
        </div>
        {openCount > 0 && (
          <span className="field-label rounded-full border border-warning/45 bg-warning/10 px-3.5 py-1.5 text-warning-strong">
            {openCount} open
          </span>
        )}
      </div>

      {/* Filter tabs */}
      <div role="tablist" aria-label="Return status" className="ui-round inline-flex w-fit gap-2">
        {(['all', 'open', 'resolved'] as Filter[]).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`rounded-full border px-4 py-2 text-[0.75rem] font-medium capitalize transition-colors ${
              filter === f ? 'border-ink bg-ink text-page' : 'border-hairline bg-page text-muted hover:border-ink hover:text-ink'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-ui border border-hairline bg-page px-5 py-12 text-center text-sm text-muted">
          Loading...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-ui border border-hairline bg-page px-5 py-12 text-center">
          <p className="text-sm text-muted">
            {filter === 'all' ? 'No return requests yet.' : `No ${filter} return requests.`}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
          {filtered.map((r) => (
            <button
              type="button"
              key={r.id}
              onClick={() => setSelected(r)}
              className="flex w-full items-center justify-between gap-4 rounded-[20px] px-5 py-4 text-left transition-colors hover:bg-soft"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-ink">{r.customerName}</p>
                  <Badge variant={statusBadge(r.status)}>{r.status}</Badge>
                </div>
                <p className="mt-0.5 text-[0.8125rem] text-muted">
                  Order #{r.orderId.slice(0, 12)} · {formatDate(r.createdAt)}
                </p>
                <p className="mt-1 line-clamp-1 text-[0.8125rem] text-muted">{r.reason}</p>
              </div>
              <span className="flex-shrink-0 rounded-full border border-hairline px-4 py-2 font-medium text-ink">
                View
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
