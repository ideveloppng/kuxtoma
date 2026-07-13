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
      <div className="border border-[#E5E5E5] bg-[#F5F5F5] px-6 py-10 text-center text-sm text-[#737373]">
        Select a template to see the preview.
      </div>
    );
  }
  const resolved = mergeData
    ? { subject: resolveMergeTags(subject, mergeData), body: resolveMergeTags(body, mergeData) }
    : { subject, body };

  return (
    <div className="border border-[#E5E5E5] bg-white overflow-hidden">
      <div className="bg-[#0A0A0A] px-5 py-3">
        <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mb-0.5">Subject</p>
        <p className="text-sm font-bold text-white">{resolved.subject || '(no subject)'}</p>
      </div>
      <div className="px-5 py-4 border-b-4 border-accent/30">
        <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Kuxtoma</p>
      </div>
      <div className="px-5 py-5">
        <pre
          className="text-sm text-[#3A3A3A] leading-relaxed whitespace-pre-wrap font-sans"
          style={{ fontFamily: 'inherit' }}
        >
          {resolved.body}
        </pre>
      </div>
      <div className="px-5 py-3 border-t border-[#E5E5E5] text-center">
        <p className="text-[10px] text-[#AAAAAA]">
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
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />
      <div className="relative w-full max-w-md bg-white border border-[#E5E5E5] shadow-2xl">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Confirm Broadcast</p>
          <p className="text-lg font-bold text-[#0A0A0A] mt-1">Review before sending</p>
        </div>
        <div className="px-6 py-5 space-y-3">
          {[
            { label: 'Template', value: templateName },
            { label: 'Segment', value: SEGMENT_LABELS[segment as SegmentKey] ?? segment },
            { label: 'Subject', value: subject },
            { label: 'Recipients', value: `${recipientCount} vendor${recipientCount !== 1 ? 's' : ''}` },
          ].map(({ label, value }) => (
            <div key={label} className="flex gap-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] w-24 flex-shrink-0 mt-0.5">{label}</p>
              <p className="text-sm text-[#0A0A0A] font-bold break-all">{value}</p>
            </div>
          ))}
          <div className="border border-amber-200 bg-amber-50 px-4 py-3 mt-2">
            <p className="text-[11px] text-amber-700">
              Each recipient will receive a personalised email with their own name and store URL resolved from live data. This cannot be undone.
            </p>
          </div>
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5] flex items-center gap-3">
          <Button onClick={onConfirm} loading={sending}>
            Send {recipientCount} Email{recipientCount !== 1 ? 's' : ''}
          </Button>
          <button
            onClick={onCancel}
            className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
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
          <div className="border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-2">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            <p className="text-sm font-bold text-green-700">
              Sent to {lastSent.count} vendor{lastSent.count !== 1 ? 's' : ''} at {lastSent.at}
            </p>
          </div>
        )}

        {/* Template selector */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Select Template</p>
          </div>
          {templates.length === 0 ? (
            <div className="px-5 py-6 text-sm text-center text-[#737373]">
              No templates yet — go to the Templates tab to initialise them.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E5E5]">
              {templates.map((t) => {
                const active = selectedTemplate?.id === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => selectTemplate(t)}
                    className={`w-full px-5 py-3.5 text-left flex items-center gap-3 transition-colors ${
                      active ? 'bg-accent/5 border-l-2 border-accent' : 'hover:bg-[#FAFAFA]'
                    }`}
                  >
                    <span className={`text-[9px] font-bold w-5 text-center flex-shrink-0 ${active ? 'text-accent' : 'text-[#AAAAAA]'}`}>
                      #{t.sortOrder}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-bold truncate ${active ? 'text-accent' : 'text-[#0A0A0A]'}`}>{t.name}</p>
                      <p className="text-[10px] text-[#737373] truncate">
                        {SEGMENT_LABELS[t.segment as SegmentKey] ?? t.segment}
                      </p>
                    </div>
                    {active && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6B6CF4" strokeWidth="2.5">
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
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Compose</p>
          </div>
          <div className="px-5 py-5 space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Select a template or type a subject…"
                className="w-full border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Body</label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Select a template or write a message…"
                rows={12}
                className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors resize-y font-mono"
              />
            </div>
          </div>
        </div>

        {/* Recipients */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Recipients</p>
          </div>
          <div className="px-5 py-5 space-y-4">
            {/* Mode */}
            <div className="flex gap-2">
              {([['segment', 'By Segment'], ['individual', 'Select Individually']] as [RecipientMode, string][]).map(([mode, label]) => (
                <button
                  key={mode}
                  onClick={() => setRecipientMode(mode)}
                  className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest border transition-colors ${
                    recipientMode === mode
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                      : 'bg-white text-[#737373] border-[#E5E5E5] hover:border-[#0A0A0A]'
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
                  className="w-full border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                >
                  {Object.entries(SEGMENT_LABELS)
                    .filter(([k]) => k !== 'individual')
                    .map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                </select>
                {metaLoading && (
                  <p className="text-[11px] text-[#737373]">Loading vendor data for this filter…</p>
                )}
              </div>
            )}

            {/* Individual selector */}
            {recipientMode === 'individual' && (
              <div className="space-y-2">
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Search by name or email…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="flex-1 border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors"
                  />
                  <button
                    onClick={toggleAllVisible}
                    className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] whitespace-nowrap transition-colors flex-shrink-0"
                  >
                    {allVisibleSelected ? 'Deselect All' : 'Select All'}
                  </button>
                </div>
                <div className="border border-[#E5E5E5] divide-y divide-[#E5E5E5] max-h-56 overflow-y-auto">
                  {storesLoading ? (
                    <div className="px-4 py-6 text-sm text-center text-[#737373]">Loading…</div>
                  ) : filteredSearch.length === 0 ? (
                    <div className="px-4 py-6 text-sm text-center text-[#737373]">No vendors found.</div>
                  ) : filteredSearch.map((s) => {
                    const checked = selectedIds.has(s.id);
                    return (
                      <button
                        key={s.id}
                        onClick={() => toggleStore(s.id)}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${checked ? 'bg-[#F5F5F5]' : 'hover:bg-[#FAFAFA]'}`}
                      >
                        <div className={`w-4 h-4 flex-shrink-0 border flex items-center justify-center ${checked ? 'bg-accent border-accent' : 'border-[#D5D5D5]'}`}>
                          {checked && (
                            <svg width="8" height="6" viewBox="0 0 12 10" fill="none">
                              <path d="M1 5l3.5 3.5L11 1" stroke="white" strokeWidth="2" strokeLinecap="square"/>
                            </svg>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#0A0A0A] truncate">{s.name}</p>
                          <p className="text-[11px] text-[#737373] truncate">{s.vendorEmail}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-[#E5E5E5]">
              <p className="text-sm text-[#737373]">
                <span className="text-base font-bold text-[#0A0A0A]">{recipients.length}</span>{' '}
                vendor{recipients.length !== 1 ? 's' : ''} will receive this email
              </p>
              <Button
                onClick={() => setConfirmOpen(true)}
                disabled={!canSend}
                loading={sending}
              >
                Review & Send →
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Right column: live preview ── */}
      <div className="space-y-4">
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between gap-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Live Preview</p>
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-[10px] text-[#737373] flex-shrink-0">Preview as:</p>
              <select
                value={previewStoreId}
                onChange={(e) => setPreviewStoreId(e.target.value)}
                className="border border-[#E5E5E5] px-3 py-1.5 text-[11px] bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black max-w-[180px] truncate"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              {previewLoading && (
                <div className="w-3 h-3 border border-accent border-t-transparent rounded-full animate-spin flex-shrink-0" />
              )}
            </div>
          </div>
          <div className="px-5 py-5">
            {previewStore && previewMergeData && (
              <div className="mb-3 flex flex-wrap gap-3 text-[10px] text-[#737373]">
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

        <div className="border border-[#E5E5E5] bg-white px-5 py-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-2">Available Merge Tags</p>
          <div className="flex flex-wrap gap-2">
            {[
              '{{first_name}}', '{{store_name}}', '{{store_url}}', '{{store_slug}}', '{{dashboard_url}}',
              '{{products_status}}', '{{payment_status}}', '{{delivery_status}}', '{{url_status}}',
            ].map((tag) => (
              <code
                key={tag}
                className="text-[10px] bg-[#F5F5F5] border border-[#E5E5E5] px-2 py-1 text-accent font-mono"
              >
                {tag}
              </code>
            ))}
          </div>
          <p className="text-[10px] text-[#737373] mt-2">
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
