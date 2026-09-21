'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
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
    <div className="space-y-10 max-w-3xl">

      <div>
        <h1 className="text-lg font-bold tracking-tight text-ink">Push Notifications</h1>
        <p className="text-[11px] text-muted mt-0.5">Send notifications to vendor mobile apps</p>
      </div>

      {/* ── Compose form ── */}
      <section>
        <h2 className="text-[10px] font-bold uppercase tracking-widest text-muted mb-4">Compose</h2>
        <form onSubmit={handleSend} className="border border-hairline bg-page">
          <div className="divide-y divide-hairline">

            {/* Target */}
            <div className="px-6 py-4 flex flex-col gap-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Target Audience</label>
              <div className="flex gap-2 flex-wrap">
                {(['all', 'plan', 'vendor'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTarget(t)}
                    className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest border transition-colors ${
                      target === t ? 'bg-ink text-page border-ink' : 'border-hairline text-muted hover:border-ink hover:text-ink'
                    }`}
                  >
                    {t === 'all' ? 'All Vendors' : t === 'plan' ? 'By Plan' : 'Single Vendor'}
                  </button>
                ))}
              </div>

              {target === 'plan' && (
                <div className="flex gap-2 flex-wrap mt-1">
                  {PLANS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setTargetPlan(p)}
                      className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest border transition-colors ${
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
                    placeholder="Search vendor name or email…"
                    className="w-full border border-hairline px-3 py-2 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink"
                  />
                  {vendors.length > 0 && !selectedVendor && (
                    <div className="absolute top-full left-0 right-0 bg-page border border-hairline shadow-lg z-10 max-h-48 overflow-y-auto">
                      {loadingVendors ? (
                        <p className="px-3 py-2 text-xs text-muted">Searching…</p>
                      ) : vendors.map((v) => (
                        <button
                          key={v.uid}
                          type="button"
                          onClick={() => { setSelectedVendor(v); setVendorSearch(''); setVendors([]); }}
                          className="w-full text-left px-3 py-2.5 text-sm hover:bg-soft border-b border-hairline last:border-0"
                        >
                          <p className="font-semibold text-ink text-xs">{v.displayName}</p>
                          <p className="text-[11px] text-muted">{v.email}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Title */}
            <div className="px-6 py-4 flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={65}
                placeholder="e.g. New feature available!"
                className="w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink"
              />
              <p className="text-[10px] text-muted text-right">{title.length}/65</p>
            </div>

            {/* Body */}
            <div className="px-6 py-4 flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Message *</label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={200}
                rows={3}
                placeholder="Write your notification message…"
                className="w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink resize-none"
              />
              <p className="text-[10px] text-muted text-right">{body.length}/200</p>
            </div>

          </div>

          {/* Preview */}
          {(title || body) && (
            <div className="px-6 py-4 border-t border-hairline bg-soft">
              <p className="text-[9px] font-bold uppercase tracking-widest text-muted mb-2">Preview</p>
              <div className="bg-page border border-hairline rounded-xl px-4 py-3 max-w-xs shadow-sm">
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="w-5 h-5 bg-ink rounded-md flex-shrink-0" />
                  <span className="text-[9px] font-bold uppercase tracking-widest text-muted">Kuxtoma</span>
                </div>
                <p className="text-sm font-bold text-ink leading-tight">{title || 'Title'}</p>
                <p className="text-xs text-muted mt-0.5 leading-snug">{body || 'Message body'}</p>
              </div>
            </div>
          )}

          <div className="px-6 py-4 border-t border-hairline flex items-center gap-4">
            <button
              type="submit"
              disabled={sending}
              className="bg-ink text-page px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-ink/90 transition-colors disabled:opacity-40 flex items-center gap-2"
            >
              {sending && <span className="w-3 h-3 border-2 border-page border-t-transparent animate-spin" />}
              {sending ? 'Sending…' : 'Send Notification'}
            </button>
            <p className="text-[10px] text-muted">
              {target === 'all' ? 'All vendors with the app installed' :
               target === 'plan' ? `Vendors on the ${targetPlan} plan` :
               selectedVendor ? selectedVendor.displayName : 'Select a vendor above'}
            </p>
          </div>
        </form>
      </section>

      {/* ── History ── */}
      <section>
        <h2 className="text-[10px] font-bold uppercase tracking-widest text-muted mb-4">History</h2>
        {loadingLogs ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : logs.length === 0 ? (
          <div className="border border-hairline bg-page px-6 py-8 text-center">
            <p className="text-sm text-muted">No notifications sent yet.</p>
          </div>
        ) : (
          <div className="border border-hairline bg-page overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-hairline bg-soft">
                  <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted">Notification</th>
                  <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted hidden sm:table-cell">Target</th>
                  <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted">Delivered</th>
                  <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted hidden md:table-cell">Sent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-soft">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink text-xs">{log.title}</p>
                      <p className="text-[11px] text-muted mt-0.5 line-clamp-1">{log.body}</p>
                    </td>
                    <td className="px-5 py-3 hidden sm:table-cell">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted bg-soft px-2 py-1">
                        {targetLabel(log)}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-bold text-ink">{log.sentCount}</span>
                      {log.failedCount > 0 && (
                        <span className="text-[10px] text-danger-strong ml-1">({log.failedCount} failed)</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-[11px] text-muted hidden md:table-cell">{formatDate(log.sentAt)}</td>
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
