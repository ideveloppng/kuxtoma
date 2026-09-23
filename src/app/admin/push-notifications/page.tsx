'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import Button from '../../../components/Button';
import toast from 'react-hot-toast';

const PLANS = ['starter', 'growth', 'premium', 'enterprise'];

interface Log {
  id: string;
  title: string;
  body: string;
  target: 'all' | 'plan' | 'vendor';
  targetPlan?: string;
  targetVendorName?: string;
  sentCount: number;
  failedCount: number;
  sentAt: number | null;
}

interface Vendor {
  uid: string;
  displayName: string;
  email: string;
}

export default function AdminPushNotificationsPage() {
  const { user } = useAuth();

  const [title, setTitle]     = useState('');
  const [body, setBody]       = useState('');
  const [target, setTarget]   = useState<'all' | 'plan' | 'vendor'>('all');
  const [targetPlan, setTargetPlan]   = useState('starter');
  const [vendorSearch, setVendorSearch] = useState('');
  const [vendors, setVendors]   = useState<Vendor[]>([]);
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [loadingVendors, setLoadingVendors] = useState(false);
  const [sending, setSending]   = useState(false);
  const [logs, setLogs]         = useState<Log[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  async function getToken() {
    return user ? await (user as any).getIdToken() : '';
  }

  async function loadLogs() {
    setLoadingLogs(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/admin/send-push', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.logs) setLogs(data.logs);
    } catch {
      toast.error('Failed to load history');
    } finally {
      setLoadingLogs(false);
    }
  }

  useEffect(() => {
    if (!user) return;
    setLoadingLogs(true);
    (user as any).getIdToken().then((token: string) =>
      fetch('/api/admin/send-push', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => r.json())
        .then((data) => { if (data.logs) setLogs(data.logs); })
        .catch(() => toast.error('Failed to load history'))
        .finally(() => setLoadingLogs(false))
    );
  }, [user]);

  async function searchVendors(q: string) {
    if (!q.trim()) { setVendors([]); return; }
    setLoadingVendors(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/admin/vendors?q=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setVendors(data.vendors ?? []);
    } catch {
      setVendors([]);
    } finally {
      setLoadingVendors(false);
    }
  }

  useEffect(() => {
    const q = vendorSearch;
    if (!q.trim()) { setVendors([]); return; }
    setLoadingVendors(true);
    const t = setTimeout(() => {
      (user as any)?.getIdToken().then((token: string) =>
        fetch(`/api/admin/vendors?q=${encodeURIComponent(q)}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((r) => r.json())
          .then((data) => setVendors(data.vendors ?? []))
          .catch(() => setVendors([]))
          .finally(() => setLoadingVendors(false))
      );
    }, 350);
    return () => clearTimeout(t);
  }, [vendorSearch, user]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) { toast.error('Title and body are required'); return; }
    if (target === 'vendor' && !selectedVendor) { toast.error('Select a vendor'); return; }
    setSending(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/admin/send-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title,
          body,
          target,
          ...(target === 'plan' ? { targetPlan } : {}),
          ...(target === 'vendor' && selectedVendor ? { targetVendorUid: selectedVendor.uid } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Sent to ${data.sent} device${data.sent !== 1 ? 's' : ''}${data.failed > 0 ? ` (${data.failed} failed)` : ''}`);
      setTitle(''); setBody(''); setSelectedVendor(null); setVendorSearch('');
      await loadLogs();
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to send');
    } finally {
      setSending(false);
    }
  }

  function formatDate(ts: number | null) {
    if (!ts) return '—';
    return new Date(ts).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function targetLabel(log: Log) {
    if (log.target === 'all') return 'All vendors';
    if (log.target === 'plan') return `${log.targetPlan?.charAt(0).toUpperCase()}${log.targetPlan?.slice(1)} plan`;
    return log.targetVendorName ?? 'Specific vendor';
  }

  return (
    <div className="max-w-3xl space-y-10">

      <div>
        <h1 className="text-lg font-medium tracking-tight text-ink">Push Notifications</h1>
        <p className="mt-0.5 text-[0.8125rem] text-muted">Send notifications to vendor mobile apps</p>
      </div>

      {/* ── Compose form ── */}
      <section>
        <h2 className="field-label mb-4">Compose</h2>
        <form onSubmit={handleSend} className="rounded-ui border border-hairline bg-page">
          <div className="divide-y divide-hairline">

            {/* Target */}
            <div className="px-6 py-4 flex flex-col gap-2">
              <label className="field-label text-ink">Target Audience</label>
              <div className="flex flex-wrap gap-2">
                {(['all', 'plan', 'vendor'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTarget(t)}
                    className={`rounded-full border px-4 py-2 text-[0.75rem] font-medium transition-colors ${
                      target === t ? 'bg-ink text-page border-ink' : 'border-hairline text-muted hover:border-ink hover:text-ink'
                    }`}
                  >
                    {t === 'all' ? 'All Vendors' : t === 'plan' ? 'By Plan' : 'Single Vendor'}
                  </button>
                ))}
              </div>

              {target === 'plan' && (
                <div className="mt-1 flex flex-wrap gap-2">
                  {PLANS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setTargetPlan(p)}
                      className={`rounded-full border px-3.5 py-1.5 text-[0.6875rem] font-medium capitalize transition-colors ${
                        targetPlan === p ? 'bg-ink text-page border-ink' : 'border-hairline text-muted hover:border-ink'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}

              {target === 'vendor' && (
                <div className="relative mt-1 max-w-xs">
                  <input
                    type="text"
                    value={selectedVendor ? `${selectedVendor.displayName} (${selectedVendor.email})` : vendorSearch}
                    onChange={(e) => { setSelectedVendor(null); setVendorSearch(e.target.value); }}
                    placeholder="Search vendor name or email"
                    className="w-full rounded-ui border border-hairline bg-soft px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
                  />
                  {vendors.length > 0 && !selectedVendor && (
                    <div className="absolute left-0 right-0 top-full z-10 max-h-48 overflow-y-auto rounded-ui border border-hairline bg-page shadow-lg">
                      {loadingVendors ? (
                        <p className="px-3 py-2 text-xs text-muted">Searching…</p>
                      ) : vendors.map((v) => (
                        <button
                          key={v.uid}
                          type="button"
                          onClick={() => { setSelectedVendor(v); setVendorSearch(''); setVendors([]); }}
                          className="w-full border-b border-hairline px-3 py-2.5 text-left text-sm last:border-0 hover:bg-soft"
                        >
                          <p className="text-xs font-medium text-ink">{v.displayName}</p>
                          <p className="text-[0.8125rem] text-muted">{v.email}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Title */}
            <div className="flex flex-col gap-1.5 px-6 py-4">
              <label className="field-label text-ink">Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={65}
                placeholder="e.g. New feature available!"
                className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />
              <p className="text-right text-[0.75rem] text-muted">{title.length}/65</p>
            </div>

            {/* Body */}
            <div className="flex flex-col gap-1.5 px-6 py-4">
              <label className="field-label text-ink">Message *</label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={200}
                rows={3}
                placeholder="Write your notification message"
                className="w-full resize-none rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />
              <p className="text-right text-[0.75rem] text-muted">{body.length}/200</p>
            </div>

          </div>

          {/* Preview */}
          {(title || body) && (
            <div className="border-t border-hairline bg-soft px-6 py-4">
              <p className="field-label mb-2">Preview</p>
              <div className="max-w-xs rounded-ui border border-hairline bg-page px-4 py-3 shadow-sm">
                <div className="mb-1.5 flex items-center gap-2">
                  <div className="h-5 w-5 flex-shrink-0 rounded-md bg-ink" />
                  <span className="field-label">Kuxtoma</span>
                </div>
                <p className="text-sm font-medium leading-tight text-ink">{title || 'Title'}</p>
                <p className="mt-0.5 text-xs leading-snug text-muted">{body || 'Message body'}</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-4 border-t border-hairline px-6 py-4">
            <Button type="submit" loading={sending}>Send Notification</Button>
            <p className="text-[0.8125rem] text-muted">
              {target === 'all' ? 'All vendors with the app installed' :
               target === 'plan' ? `Vendors on the ${targetPlan} plan` :
               selectedVendor ? selectedVendor.displayName : 'Select a vendor above'}
            </p>
          </div>
        </form>
      </section>

      {/* ── History ── */}
      <section>
        <h2 className="field-label mb-4">History</h2>
        {loadingLogs ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : logs.length === 0 ? (
          <div className="rounded-ui border border-hairline bg-page px-6 py-8 text-center">
            <p className="text-sm text-muted">No notifications sent yet.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-ui border border-hairline bg-page">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-hairline bg-soft">
                  <th className="field-label px-5 py-3 text-left">Notification</th>
                  <th className="field-label hidden px-5 py-3 text-left sm:table-cell">Target</th>
                  <th className="field-label px-5 py-3 text-left">Delivered</th>
                  <th className="field-label hidden px-5 py-3 text-left md:table-cell">Sent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-soft">
                    <td className="px-5 py-3">
                      <p className="text-xs font-medium text-ink">{log.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-[0.8125rem] text-muted">{log.body}</p>
                    </td>
                    <td className="hidden px-5 py-3 sm:table-cell">
                      <span className="rounded-full bg-soft px-2.5 py-1 text-[0.6875rem] font-medium text-muted">
                        {targetLabel(log)}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-medium tnum text-ink">{log.sentCount}</span>
                      {log.failedCount > 0 && (
                        <span className="ml-1 text-[0.75rem] text-danger-strong">({log.failedCount} failed)</span>
                      )}
                    </td>
                    <td className="hidden px-5 py-3 text-[0.8125rem] text-muted md:table-cell">{formatDate(log.sentAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

    </div>
  );
}
