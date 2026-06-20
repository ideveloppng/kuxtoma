'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getReturnRequestsForStore, updateReturnRequest } from '../../../lib/firestore';
import type { Store, ReturnRequest } from '../../../lib/types';
import Badge from '../../../components/Badge';
import { formatDate } from '../../../lib/firestore';
import Link from 'next/link';
import toast from 'react-hot-toast';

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
      <button
        onClick={onBack}
        className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors flex items-center gap-1.5"
      >
        ← Back to Returns
      </button>

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Return Request</p>
          <h2 className="text-lg font-bold tracking-tighter text-[#0A0A0A]">#{request.orderId.slice(0, 12)}</h2>
          <p className="text-sm text-[#737373] mt-0.5">{formatDate(request.createdAt)}</p>
        </div>
        <Badge variant={statusBadge(request.status)} className="flex-shrink-0">
          {request.status}
        </Badge>
      </div>

      {/* Customer */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Customer</p>
        </div>
        <div className="px-5 py-4 space-y-2">
          <div className="flex justify-between gap-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Name</p>
            <p className="text-sm text-[#0A0A0A]">{request.customerName}</p>
          </div>
          <div className="flex justify-between gap-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Email</p>
            <a href={`mailto:${request.customerEmail}`} className="text-sm text-[#0A0A0A] hover:underline">
              {request.customerEmail}
            </a>
          </div>
          {request.customerWhatsapp && (
            <div className="flex justify-between gap-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">WhatsApp</p>
              <a
                href={`https://wa.me/${request.customerWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${request.customerName}, regarding your return request for order #${request.orderId.slice(0, 8)}.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-[#0A0A0A] hover:underline flex items-center gap-1.5"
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
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Reason for Return</p>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm text-[#737373] leading-relaxed">{request.reason}</p>
        </div>
      </div>

      {/* Order link */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Order</p>
        </div>
        <div className="px-5 py-4 flex items-center justify-between">
          <p className="text-sm font-mono text-[#0A0A0A]">#{request.orderId.slice(0, 14)}</p>
          <Link
            href={`/vendor/orders?id=${request.orderId}`}
            className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
          >
            View Order →
          </Link>
        </div>
      </div>

      {/* Actions */}
      {request.status === 'open' && (
        <div className="flex items-center gap-3">
          <button
            onClick={handleResolve}
            disabled={resolving}
            className="bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {resolving && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            Mark as Resolved
          </button>
          <a
            href={`mailto:${request.customerEmail}?subject=Return Request — Order %23${request.orderId.slice(0, 8)}&body=Hi ${encodeURIComponent(request.customerName)},%0A%0AThank you for reaching out about your return request.`}
            className="px-6 py-3 border border-[#E5E5E5] text-[10px] font-bold uppercase tracking-[0.2em] text-[#737373] hover:text-[#0A0A0A] hover:border-black transition-colors"
          >
            Reply via Email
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
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Store</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Return Requests</h2>
        </div>
        {openCount > 0 && (
          <span className="text-[10px] font-bold uppercase tracking-widest text-amber-700 bg-amber-50 border border-amber-300 px-3 py-1.5">
            {openCount} open
          </span>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex border border-[#E5E5E5] bg-white w-fit">
        {(['all', 'open', 'resolved'] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest transition-colors ${
              filter === f ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="border border-[#E5E5E5] bg-white px-5 py-12 text-center text-sm text-[#737373]">
          Loading...
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-[#E5E5E5] bg-white px-5 py-12 text-center">
          <p className="text-sm text-[#737373]">
            {filter === 'all' ? 'No return requests yet.' : `No ${filter} return requests.`}
          </p>
        </div>
      ) : (
        <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
          {filtered.map((r) => (
            <div
              key={r.id}
              onClick={() => setSelected(r)}
              className="px-5 py-4 flex items-start justify-between gap-4 hover:bg-[#F9F9F9] cursor-pointer transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-[#0A0A0A]">{r.customerName}</p>
                  <Badge variant={statusBadge(r.status)}>{r.status}</Badge>
                </div>
                <p className="text-[11px] text-[#737373] mt-0.5">
                  Order #{r.orderId.slice(0, 12)} · {formatDate(r.createdAt)}
                </p>
                <p className="text-[11px] text-[#737373] mt-1 line-clamp-1">{r.reason}</p>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#737373] flex-shrink-0 mt-0.5">
                View →
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
