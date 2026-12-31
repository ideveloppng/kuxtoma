'use client';

import { IconCheck, IconClock, IconRotateLeft } from '../../../components/vendor/icons';
import ListBar, { matches } from '../../../components/dash/ListBar';
import Stats from '../../../components/dash/Stats';
import { TableSkeleton } from '../../../components/Skeleton';
import EmptyState from '../../../components/EmptyState';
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
  const [query, setQuery]       = useState('');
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

  const filtered = requests.filter((r) => (filter === 'all' || r.status === filter) && matches(query, r.customerName, r.orderId, r.reason));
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
    <div className="space-y-4 w-full">
      <h1 className="kd-title">Return Requests</h1>

      <Stats
        items={[
          { label: 'Open', value: openCount, sub: openCount ? 'Waiting for your answer' : 'All dealt with', icon: <IconClock size={19} />, tone: 'amber' },
          { label: 'Resolved', value: requests.length - openCount, sub: 'Dealt with', icon: <IconCheck size={19} />, tone: 'green' },
          { label: 'All requests', value: requests.length, sub: 'Since you opened', icon: <IconRotateLeft size={19} />, tone: 'blue' },
        ]}
      />

      <ListBar
        label="Return status"
        tabs={(['all', 'open', 'resolved'] as Filter[]).map((f) => ({ id: f, label: f, count: f === 'all' ? requests.length : f === 'open' ? openCount : requests.length - openCount }))}
        value={filter}
        onPick={setFilter}
        query={query}
        onQuery={setQuery}
        placeholder="Find a return"
      />

      {loading ? <TableSkeleton rows={5} /> : filtered.length === 0 ? (
        <div className="table-wrap ui-round"><EmptyState title={query ? 'No return matches that.' : filter === 'all' ? 'No return requests yet.' : `No ${filter} return requests.`} /></div>
      ) : (
        <section className="kd-card">
          <div className="kd-rows is-list">
            {filtered.map((r) => (
              <button type="button" key={r.id} onClick={() => setSelected(r)}>
                <i>{r.customerName.slice(0, 1)}</i>
                <span><b>{r.customerName}</b><small>{r.reason}</small></span>
                <span className="is-extra"><b>{formatDate(r.createdAt)}</b><small>#{r.orderId.slice(0, 8)}</small></span>
                <span className="is-sum"><Badge variant={statusBadge(r.status)}>{r.status}</Badge></span>
                <em className={r.status === 'open' ? 'is-main' : undefined}>View</em>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
