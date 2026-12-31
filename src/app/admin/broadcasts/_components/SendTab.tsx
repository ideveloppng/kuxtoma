'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { getAllStores, getUser, storeHasProducts, storeHasCategories } from '../../../../lib/firestore';
import type { Store, EmailTemplate } from '../../../../lib/types';
import {
  SEGMENT_LABELS, SEGMENT_NEEDS_META, filterBySegment, hasPayment, hasDelivery, hasCustomUrl,
  type SegmentKey, type StoreMeta,
} from '../../../../lib/emailSegments';
import { resolveMergeTags, getStoreUrl, getFirstName, type VendorMergeData } from '../../../../lib/mergeTags';
import Button from '../../../../components/Button';
import { auth } from '../../../../../config/firebase';
import toast from 'react-hot-toast';

interface Props {
  templates: EmailTemplate[];
}

// ─── Live preview ─────────────────────────────────────────────────────────────

function EmailPreview({ subject, body, mergeData }: { subject: string; body: string; mergeData: VendorMergeData | null }) {
  if (!subject && !body) {
    return (
      <div className="rounded-ui border border-hairline bg-soft px-6 py-10 text-center text-sm text-muted">
        Select a template to see the preview.
      </div>
    );
  }
  const resolved = mergeData
    ? { subject: resolveMergeTags(subject, mergeData), body: resolveMergeTags(body, mergeData) }
    : { subject, body };

  return (
    // Fixed literal colours, not design tokens: this mocks how the email renders in a
    // recipient's inbox, which is unaffected by the admin's own dashboard theme.
    <div className="overflow-hidden rounded-ui border border-hairline" style={{ backgroundColor: '#FFFFFF' }}>
      <div className="px-5 py-3" style={{ backgroundColor: '#0B0C0E' }}>
        <p className="mb-0.5 text-[0.6875rem] font-medium uppercase tracking-[0.14em]" style={{ color: 'rgba(255,255,255,.4)' }}>Subject</p>
        <p className="text-sm font-medium" style={{ color: '#FFFFFF' }}>{resolved.subject || '(no subject)'}</p>
      </div>
      <div className="border-b-4 px-5 py-4" style={{ borderColor: 'rgba(107,108,244,.3)' }}>
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em]" style={{ color: '#8A8A84' }}>Kuxtoma</p>
      </div>
      <div className="px-5 py-5">
        <pre
          className="whitespace-pre-wrap text-sm leading-relaxed"
          style={{ fontFamily: 'inherit', color: '#0A0A0B' }}
        >
          {resolved.body}
        </pre>
      </div>
      <div className="border-t px-5 py-3 text-center" style={{ borderColor: '#E5E5E0' }}>
        <p className="text-[0.75rem]" style={{ color: '#64646A' }}>
          Vendor Dashboard · Contact Support · To stop receiving emails, reply &quot;Unsubscribe&quot;
        </p>
      </div>
    </div>
  );
}

// ─── Confirmation modal ───────────────────────────────────────────────────────

function ConfirmModal({
  templateName, subject, recipientCount, segment, onConfirm, onCancel, sending,
}: {
  templateName: string; subject: string; recipientCount: number; segment: string;
  onConfirm: () => void; onCancel: () => void; sending: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="modal-scrim absolute inset-0 bg-deep/60" onClick={onCancel} />
      <div className="modal-panel relative w-full max-w-md rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-6 py-5">
          <p className="field-label">Confirm Broadcast</p>
          <p className="mt-1 text-lg font-medium tracking-tight text-ink">Review before sending</p>
        </div>
        <div className="space-y-3 px-6 py-5">
          {[
            { label: 'Template', value: templateName },
            { label: 'Segment', value: SEGMENT_LABELS[segment as SegmentKey] ?? segment },
            { label: 'Subject', value: subject },
            { label: 'Recipients', value: `${recipientCount} vendor${recipientCount !== 1 ? 's' : ''}` },
          ].map(({ label, value }) => (
            <div key={label} className="flex gap-4">
              <p className="field-label mt-0.5 w-24 flex-shrink-0">{label}</p>
              <p className="break-all text-sm font-medium text-ink">{value}</p>
            </div>
          ))}
          <div className="mt-2 rounded-ui border border-warning/30 bg-warning/10 px-4 py-3">
            <p className="text-[0.8125rem] text-warning-strong">
              Each recipient will receive a personalised email with their own name and store URL resolved from live data. This cannot be undone.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 border-t border-hairline px-6 py-5">
          <Button onClick={onConfirm} loading={sending}>
            Send {recipientCount} Email{recipientCount !== 1 ? 's' : ''}
          </Button>
          <button
            onClick={onCancel}
            className="text-[0.8125rem] font-medium text-muted transition-colors hover:text-ink"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Send tab ────────────────────────────────────────────────────────────

export default function SendTab({ templates }: Props) {
  // Store + meta state
  const [stores, setStores]           = useState<Store[]>([]);
  const [storesLoading, setStoresLoading] = useState(true);
  const [meta, setMeta]               = useState<Map<string, StoreMeta>>(new Map());
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaLoaded, setMetaLoaded]   = useState(false);

  // Template + compose state
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [subject, setSubject]   = useState('');
  const [body, setBody]         = useState('');

  // Recipient state
  type RecipientMode = 'segment' | 'individual';
  const [recipientMode, setRecipientMode]     = useState<RecipientMode>('segment');
  const [selectedSegment, setSelectedSegment] = useState<SegmentKey>('all');
  const [selectedIds, setSelectedIds]         = useState<Set<string>>(new Set());
  const [search, setSearch]                   = useState('');

  // Preview state
  const [previewStoreId, setPreviewStoreId]   = useState<string>('');
  const [previewMergeData, setPreviewMergeData] = useState<VendorMergeData | null>(null);
  const [previewLoading, setPreviewLoading]   = useState(false);

  // Send state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending]         = useState(false);
  const [lastSent, setLastSent]       = useState<{ count: number; at: string } | null>(null);

  // Load all stores on mount
  useEffect(() => {
    getAllStores()
      .then((s) => { setStores(s); setStoresLoading(false); if (s.length > 0) setPreviewStoreId(s[0].id); })
      .catch(() => setStoresLoading(false));
  }, []);

  // Load product/category meta when a segment that needs it is selected
  const needsMeta = SEGMENT_NEEDS_META.has(selectedSegment);
  useEffect(() => {
    if (!needsMeta || metaLoaded || metaLoading || stores.length === 0) return;
    setMetaLoading(true);
    Promise.all(
      stores.map(async (s) => {
        const [hp, hc] = await Promise.all([storeHasProducts(s.id), storeHasCategories(s.id)]);
        return [s.id, { hasProducts: hp, hasCategories: hc }] as [string, StoreMeta];
      })
    ).then((entries) => {
      setMeta(new Map(entries));
      setMetaLoaded(true);
      setMetaLoading(false);
    }).catch(() => setMetaLoading(false));
  }, [needsMeta, metaLoaded, metaLoading, stores]);

  // Build preview merge data when preview store changes
  const loadPreviewMergeData = useCallback(async (storeId: string) => {
    if (!storeId) return;
    setPreviewLoading(true);
    try {
      const store = stores.find((s) => s.id === storeId);
      if (!store) return;
      const profile = await getUser(store.vendorId);
      const [hp, hc] = await Promise.all([storeHasProducts(storeId), storeHasCategories(storeId)]);
      setPreviewMergeData({
        firstName:    getFirstName(profile?.displayName ?? ''),
        storeName:    store.name,
        storeUrl:     getStoreUrl(store.slug, store.subdomain),
        storeSlug:    store.slug,
        dashboardUrl: `${process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com'}/vendor`,
        hasProducts:  hp,
        hasPayment:   hasPayment(store),
        hasDelivery:  hasDelivery(store),
        hasCustomUrl: hasCustomUrl(store),
      });
    } finally {
      setPreviewLoading(false);
    }
  }, [stores]);

  useEffect(() => { if (previewStoreId) loadPreviewMergeData(previewStoreId); }, [previewStoreId, loadPreviewMergeData]);

  // Compute recipients
  const recipients = useMemo<Store[]>(() => {
    if (recipientMode === 'individual') return stores.filter((s) => selectedIds.has(s.id));
    return filterBySegment(stores, selectedSegment, meta);
  }, [stores, recipientMode, selectedSegment, selectedIds, meta]);

  const filteredSearch = useMemo<Store[]>(() => {
    const q = search.trim().toLowerCase();
    return q ? stores.filter((s) => s.name.toLowerCase().includes(q) || s.vendorEmail.toLowerCase().includes(q)) : stores;
  }, [stores, search]);

  // Handlers
  function selectTemplate(t: EmailTemplate) {
    setSelectedTemplate(t);
    setSubject(t.subject);
    setBody(t.body);
  }

  function toggleStore(id: string) {
    setSelectedIds((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  function toggleAllVisible() {
    const ids = filteredSearch.map((s) => s.id);
    const allSel = ids.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const n = new Set(prev);
      allSel ? ids.forEach((id) => n.delete(id)) : ids.forEach((id) => n.add(id));
      return n;
    });
  }

  async function handleSend() {
    setSending(true);
    setConfirmOpen(false);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/admin/broadcast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          subject:      subject.trim(),
          body:         body.trim(),
          storeIds:     recipients.map((s) => s.id),
          templateId:   selectedTemplate?.id ?? '',
          templateName: selectedTemplate?.name ?? 'Custom',
          segment:      recipientMode === 'segment' ? selectedSegment : 'individual',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to send');
      setLastSent({ count: data.sent, at: new Date().toLocaleTimeString() });
      toast.success(`Sent to ${data.sent} vendor${data.sent !== 1 ? 's' : ''}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send');
    } finally {
      setSending(false);
    }
  }

  const allVisibleSelected = filteredSearch.length > 0 && filteredSearch.every((s) => selectedIds.has(s.id));
  const canSend = subject.trim() && body.trim() && recipients.length > 0 && !sending;
  const previewStore = stores.find((s) => s.id === previewStoreId);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* ── Left column: template + compose + recipients ── */}
      <div className="space-y-5">

        {lastSent && (
          <div className="flex items-center gap-2 rounded-ui border border-success/30 bg-success/10 px-4 py-3">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-success-strong">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            <p className="text-sm font-medium text-success-strong">
              Sent to {lastSent.count} vendor{lastSent.count !== 1 ? 's' : ''} at {lastSent.at}
            </p>
          </div>
        )}

        {/* Template selector */}
        <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-5 py-4">
            <p className="field-label text-ink">Select Template</p>
          </div>
          {templates.length === 0 ? (
            <div className="px-5 py-6 text-sm text-center text-muted">
              No templates yet, go to the Templates tab to initialise them.
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {templates.map((t) => {
                const active = selectedTemplate?.id === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => selectTemplate(t)}
                    className={`flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors ${
                      active ? 'border-l-2 border-accent bg-accent/5' : 'hover:bg-soft'
                    }`}
                  >
                    <span className={`w-5 flex-shrink-0 text-center text-[0.6875rem] font-medium ${active ? 'text-accent' : 'text-muted'}`}>
                      #{t.sortOrder}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${active ? 'text-accent' : 'text-ink'}`}>{t.name}</p>
                      <p className="truncate text-[0.75rem] text-muted">
                        {SEGMENT_LABELS[t.segment as SegmentKey] ?? t.segment}
                      </p>
                    </div>
                    {active && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="flex-shrink-0 text-accent">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Compose */}
        <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-5 py-4">
            <p className="field-label text-ink">Compose</p>
          </div>
          <div className="space-y-4 px-5 py-5">
            <div className="flex flex-col gap-1.5">
              <label className="field-label text-ink">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Select a template or type a subject"
                className="w-full rounded-ui border border-hairline bg-soft px-4 py-2.5 text-sm text-ink placeholder:text-muted transition-colors focus:border-ink focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="field-label text-ink">Body</label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Select a template or write a message"
                rows={12}
                className="w-full resize-y rounded-ui border border-hairline bg-soft px-4 py-3 font-mono text-sm text-ink placeholder:text-muted transition-colors focus:border-ink focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Recipients */}
        <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-5 py-4">
            <p className="field-label text-ink">Recipients</p>
          </div>
          <div className="space-y-4 px-5 py-5">
            {/* Mode */}
            <div role="tablist" aria-label="Recipient mode" className="ui-round inline-flex gap-1 rounded-full bg-soft p-1">
              {([['segment', 'By Segment'], ['individual', 'Select Individually']] as [RecipientMode, string][]).map(([mode, label]) => (
                <button
                  key={mode}
                  role="tab"
                  aria-selected={recipientMode === mode}
                  onClick={() => setRecipientMode(mode)}
                  className={`rounded-full px-4 py-1.5 text-[0.75rem] font-medium transition-colors ${
                    recipientMode === mode ? 'bg-ink text-page' : 'text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Segment selector */}
            {recipientMode === 'segment' && (
              <div className="space-y-2">
                <select
                  value={selectedSegment}
                  onChange={(e) => setSelectedSegment(e.target.value as SegmentKey)}
                  className="w-full rounded-ui border border-hairline bg-soft px-4 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
                >
                  {Object.entries(SEGMENT_LABELS)
                    .filter(([k]) => k !== 'individual')
                    .map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                </select>
                {metaLoading && (
                  <p className="text-[0.8125rem] text-muted">Loading vendor data for this filter</p>
                )}
              </div>
            )}

            {/* Individual selector */}
            {recipientMode === 'individual' && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Search by name or email"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="flex-1 rounded-ui border border-hairline bg-soft px-4 py-2.5 text-sm text-ink placeholder:text-muted transition-colors focus:border-ink focus:outline-none"
                  />
                  <button
                    onClick={toggleAllVisible}
                    className="flex-shrink-0 whitespace-nowrap text-[0.75rem] font-medium text-muted transition-colors hover:text-ink"
                  >
                    {allVisibleSelected ? 'Deselect All' : 'Select All'}
                  </button>
                </div>
                <div className="max-h-56 divide-y divide-hairline overflow-y-auto rounded-ui border border-hairline">
                  {storesLoading ? (
                    <div className="px-4 py-6 text-center text-sm text-muted">Loading…</div>
                  ) : filteredSearch.length === 0 ? (
                    <div className="px-4 py-6 text-center text-sm text-muted">No vendors found.</div>
                  ) : filteredSearch.map((s) => {
                    const checked = selectedIds.has(s.id);
                    return (
                      <button
                        key={s.id}
                        onClick={() => toggleStore(s.id)}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${checked ? 'bg-soft' : 'hover:bg-soft'}`}
                      >
                        <div className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border ${checked ? 'border-accent bg-accent' : 'border-field'}`}>
                          {checked && (
                            <svg width="8" height="6" viewBox="0 0 12 10" fill="none">
                              <path d="M1 5l3.5 3.5L11 1" stroke="white" strokeWidth="2" strokeLinecap="square"/>
                            </svg>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{s.name}</p>
                          <p className="truncate text-[0.8125rem] text-muted">{s.vendorEmail}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-hairline pt-2">
              <p className="text-sm text-muted">
                <span className="text-base font-medium tnum text-ink">{recipients.length}</span>{' '}
                vendor{recipients.length !== 1 ? 's' : ''} will receive this email
              </p>
              <Button
                onClick={() => setConfirmOpen(true)}
                disabled={!canSend}
                loading={sending}
              >
                Review &amp; Send
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Right column: live preview ── */}
      <div className="space-y-4">
        <div className="rounded-ui border border-hairline bg-page">
          <div className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-4">
            <p className="field-label text-ink">Live Preview</p>
            <div className="flex min-w-0 items-center gap-2">
              <p className="flex-shrink-0 text-[0.75rem] text-muted">Preview as:</p>
              <select
                value={previewStoreId}
                onChange={(e) => setPreviewStoreId(e.target.value)}
                className="min-w-0 max-w-[180px] truncate rounded-ui border border-hairline bg-soft px-3 py-1.5 text-[0.75rem] text-ink focus:border-ink focus:outline-none"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              {previewLoading && (
                <div className="h-3 w-3 flex-shrink-0 animate-spin rounded-full border border-accent border-t-transparent" />
              )}
            </div>
          </div>
          <div className="px-5 py-5">
            {previewStore && previewMergeData && (
              <div className="mb-3 flex flex-wrap gap-3 text-[0.75rem] text-muted">
                <span>👤 {previewMergeData.firstName}</span>
                <span>🏪 {previewMergeData.storeName}</span>
                <span>🔗 {previewMergeData.storeUrl}</span>
                <span>📦 Products: {previewMergeData.hasProducts ? '✅' : '❌'}</span>
                <span>💳 Payment: {previewMergeData.hasPayment ? '✅' : '❌'}</span>
                <span>🚚 Delivery: {previewMergeData.hasDelivery ? '✅' : '❌'}</span>
              </div>
            )}
            <EmailPreview subject={subject} body={body} mergeData={previewMergeData} />
          </div>
        </div>

        <div className="rounded-ui border border-hairline bg-page px-5 py-4">
          <p className="field-label mb-2 text-ink">Available Merge Tags</p>
          <div className="flex flex-wrap gap-2">
            {[
              '{{first_name}}', '{{store_name}}', '{{store_url}}', '{{store_slug}}', '{{dashboard_url}}',
              '{{products_status}}', '{{payment_status}}', '{{delivery_status}}', '{{url_status}}',
            ].map((tag) => (
              <code
                key={tag}
                className="rounded-full border border-hairline bg-soft px-2.5 py-1 font-mono text-[0.75rem] text-accent"
              >
                {tag}
              </code>
            ))}
          </div>
          <p className="mt-2 text-[0.75rem] text-muted">
            Each tag resolves to the individual vendor&apos;s live data at send time. Missing values fall back to safe defaults.
          </p>
        </div>
      </div>

      {/* Confirmation modal */}
      {confirmOpen && (
        <ConfirmModal
          templateName={selectedTemplate?.name ?? 'Custom'}
          subject={subject}
          recipientCount={recipients.length}
          segment={recipientMode === 'segment' ? selectedSegment : 'individual'}
          onConfirm={handleSend}
          onCancel={() => setConfirmOpen(false)}
          sending={sending}
        />
      )}
    </div>
  );
}
