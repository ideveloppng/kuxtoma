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
import BackButton from '../../../components/vendor/BackButton';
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
    <div className="space-y-5 max-w-2xl">
      <BackButton label="Back to Returns" onClick={onBack} />

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="field-label mb-1">Return Request</p>
          <h2 className="text-lg font-medium tracking-tight text-ink">#{request.orderId.slice(0, 12)}</h2>
          <p className="text-sm text-muted mt-0.5">{formatDate(request.createdAt)}</p>
        </div>
        <Badge variant={statusBadge(request.status)} className="flex-shrink-0">
          {request.status}
        </Badge>
      </div>

      {/* Customer */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-5 py-4">
          <p className="field-label text-ink">Customer</p>
        </div>
        <div className="px-5 py-4 space-y-2">
          <div className="flex justify-between gap-4">
            <p className="field-label">Name</p>
            <p className="text-sm text-ink">{request.customerName}</p>
          </div>
          <div className="flex justify-between gap-4">
            <p className="field-label">Email</p>
            <a href={`mailto:${request.customerEmail}`} className="text-sm text-ink hover:underline">
              {request.customerEmail}
            </a>
          </div>
          {request.customerWhatsapp && (
            <div className="flex justify-between gap-4">
              <p className="field-label">WhatsApp</p>
              <a
                href={`https://wa.me/${toWhatsAppNumber(request.customerWhatsapp)}?text=${encodeURIComponent(`Hi ${request.customerName}, regarding your return request for order #${request.orderId.slice(0, 8)}.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-sm text-ink hover:underline"
              >
                {request.customerWhatsapp}
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-[#25D366]">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Reason */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-5 py-4">
          <p className="field-label text-ink">Reason for Return</p>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm text-muted leading-relaxed">{request.reason}</p>
        </div>
      </div>

      {/* Order link */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-5 py-4">
          <p className="field-label text-ink">Order</p>
        </div>
        <div className="px-5 py-4 flex items-center justify-between">
          <p className="text-sm font-mono text-ink">#{request.orderId.slice(0, 14)}</p>
          <Link
            href={`/vendor/orders?id=${request.orderId}`}
            className="link-draw text-[0.8125rem] text-muted"
          >
            View order
          </Link>
        </div>
      </div>

      {/* Actions */}
      {request.status === 'open' && (
        <div className="flex items-center gap-3">
          <Button onClick={handleResolve} loading={resolving}>
            Mark as Resolved
          </Button>
          <a
            href={`mailto:${request.customerEmail}?subject=Return Request, Order %23${request.orderId.slice(0, 8)}&body=Hi ${encodeURIComponent(request.customerName)},%0A%0AThank you for reaching out about your return request.`}
            className="btn btn-secondary btn-md"
          >
            <span className="btn-label">Reply via Email</span>
          </a>
        </div>
      )}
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
          <p className="field-label mb-1">Store</p>
          <h2 className="text-2xl font-medium tracking-tight text-ink">Return Requests</h2>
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
            <div
              key={r.id}
              onClick={() => setSelected(r)}
              className="flex cursor-pointer items-start justify-between gap-4 px-5 py-4 transition-colors hover:bg-soft"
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
              <span className="field-label mt-0.5 flex-shrink-0">
                View
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
