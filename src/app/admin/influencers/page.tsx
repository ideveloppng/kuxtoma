'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  getAllInfluencers,
  createInfluencer,
  updateInfluencer,
  getAllInfluencerCommissions,
  updateInfluencerCommission,
  autoConfirmElapsedCommissions,
  getInfluencerSettings,
  saveInfluencerSettings,
} from '../../../lib/firestore';
import type { Influencer, InfluencerCommission, InfluencerCommissionStatus, InfluencerSettings } from '../../../lib/types';
import { formatDate } from '../../../lib/firestore';
import Badge from '../../../components/Badge';
import Button from '../../../components/Button';
import { Input } from '../../../components/Input';
import toast from 'react-hot-toast';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://www.kuxtoma.com';

type Tab = 'influencers' | 'commissions' | 'settings';
type CommissionFilter = 'all' | InfluencerCommissionStatus;

const STATUS_BADGE: Record<InfluencerCommissionStatus, 'warning' | 'active' | 'neutral' | 'error'> = {
  pending:   'warning',
  confirmed: 'active',
  paid:      'neutral',
  voided:    'error',
};

function fmt(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 2 }).format(n);
}

function pct(r: number) {
  return `${(r * 100).toFixed(0)}%`;
}

// ─── Influencer form ──────────────────────────────────────────────────────────

const EMPTY_FORM = { name: '', email: '', phone: '', bankName: '', bankAccountNumber: '', bankAccountName: '' };

function InfluencerForm({
  initial,
  onSave,
  onCancel,
  saving,
}: {
  initial?: Partial<typeof EMPTY_FORM>;
  onSave: (data: typeof EMPTY_FORM) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState({ ...EMPTY_FORM, ...initial });
  function set(k: keyof typeof EMPTY_FORM, v: string) { setForm((p) => ({ ...p, [k]: v })); }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSave(form); }}
      className="border border-[#E5E5E5] bg-[#F9F9F9] p-5 space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input label="Full Name"      required value={form.name}  onChange={(e) => set('name',  e.target.value)} placeholder="Jane Doe" />
        <Input label="Email Address"  required type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="jane@example.com" />
        <Input label="Phone Number"   type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+234..." />
      </div>
      <div className="border-t border-[#E5E5E5] pt-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Payout Bank Details (optional)</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input label="Bank Name"       value={form.bankName}          onChange={(e) => set('bankName',          e.target.value)} placeholder="First Bank" />
          <Input label="Account Number"  value={form.bankAccountNumber} onChange={(e) => set('bankAccountNumber', e.target.value)} placeholder="0123456789" />
          <Input label="Account Name"    value={form.bankAccountName}   onChange={(e) => set('bankAccountName',   e.target.value)} placeholder="Jane Doe" />
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={saving}>Save</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminInfluencersPage() {
  const [tab, setTab] = useState<Tab>('influencers');

  // ── Influencers tab ──────────────────────────────────────────────────────────
  const [influencers, setInfluencers]   = useState<Influencer[]>([]);
  const [infLoading, setInfLoading]     = useState(true);
  const [showAddForm, setShowAddForm]   = useState(false);
  const [addSaving, setAddSaving]       = useState(false);
  const [editId, setEditId]             = useState<string | null>(null);
  const [editSaving, setEditSaving]     = useState(false);
  const [togglingId, setTogglingId]     = useState<string | null>(null);

  // ── Commissions tab ──────────────────────────────────────────────────────────
  const [commissions, setCommissions]   = useState<InfluencerCommission[]>([]);
  const [commLoading, setCommLoading]   = useState(true);
  const [commFilter, setCommFilter]     = useState<CommissionFilter>('all');
  const [actionCommId, setActionCommId] = useState<string | null>(null);

  // ── Settings tab ─────────────────────────────────────────────────────────────
  const [settings, setSettings]         = useState<InfluencerSettings>({ commissionRate: 0.30, holdPeriodDays: 14 });
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsSaving, setSettingsSaving]   = useState(false);
  const [rateInput, setRateInput]       = useState('30');
  const [holdInput, setHoldInput]       = useState('14');

  // Load influencers
  useEffect(() => {
    getAllInfluencers().then((list) => { setInfluencers(list); setInfLoading(false); });
  }, []);

  // Load commissions + auto-confirm elapsed on mount
  const loadCommissions = useCallback(async () => {
    setCommLoading(true);
    try {
      await autoConfirmElapsedCommissions();
      const list = await getAllInfluencerCommissions();
      setCommissions(list);
    } finally {
      setCommLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCommissions();
  }, [loadCommissions]);

  // Load settings
  useEffect(() => {
    getInfluencerSettings().then((s) => {
      setSettings(s);
      setRateInput(String(Math.round(s.commissionRate * 100)));
      setHoldInput(String(s.holdPeriodDays));
      setSettingsLoading(false);
    });
  }, []);

  // ── Influencer CRUD ──────────────────────────────────────────────────────────

  async function handleAddInfluencer(form: typeof EMPTY_FORM) {
    setAddSaving(true);
    try {
      const inf = await createInfluencer({ ...form, status: 'active' });
      setInfluencers((prev) => [inf, ...prev]);
      setShowAddForm(false);
      toast.success('Influencer added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create influencer');
    } finally {
      setAddSaving(false);
    }
  }

  async function handleEditInfluencer(id: string, form: typeof EMPTY_FORM) {
    setEditSaving(true);
    try {
      await updateInfluencer(id, form);
      setInfluencers((prev) => prev.map((i) => i.id === id ? { ...i, ...form } : i));
      setEditId(null);
      toast.success('Influencer updated');
    } catch {
      toast.error('Failed to update influencer');
    } finally {
      setEditSaving(false);
    }
  }

  async function handleToggleStatus(inf: Influencer) {
    if (togglingId) return;
    setTogglingId(inf.id);
    const newStatus = inf.status === 'active' ? 'inactive' : 'active';
    try {
      await updateInfluencer(inf.id, { status: newStatus });
      setInfluencers((prev) => prev.map((i) => i.id === inf.id ? { ...i, status: newStatus } : i));
      toast.success(`Influencer ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
    } catch {
      toast.error('Failed to update status');
    } finally {
      setTogglingId(null);
    }
  }

  // ── Commission actions ───────────────────────────────────────────────────────

  async function markPaid(comm: InfluencerCommission) {
    if (comm.status !== 'confirmed') return;
    setActionCommId(comm.id);
    try {
      await updateInfluencerCommission(comm.id, { status: 'paid', paidAt: new Date() as never });
      setCommissions((prev) => prev.map((c) => c.id === comm.id ? { ...c, status: 'paid' } : c));
      toast.success('Commission marked as paid');
    } catch {
      toast.error('Failed to update commission');
    } finally {
      setActionCommId(null);
    }
  }

  async function voidCommission(comm: InfluencerCommission) {
    if (comm.status === 'paid' || comm.status === 'voided') return;
    setActionCommId(comm.id);
    try {
      await updateInfluencerCommission(comm.id, { status: 'voided' });
      setCommissions((prev) => prev.map((c) => c.id === comm.id ? { ...c, status: 'voided' } : c));
      toast.success('Commission voided');
    } catch {
      toast.error('Failed to void commission');
    } finally {
      setActionCommId(null);
    }
  }

  // ── Settings ─────────────────────────────────────────────────────────────────

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const rate = parseFloat(rateInput) / 100;
    const hold = parseInt(holdInput, 10);
    if (isNaN(rate) || rate <= 0 || rate > 1) { toast.error('Commission rate must be between 1 and 100'); return; }
    if (isNaN(hold) || hold < 1)              { toast.error('Hold period must be at least 1 day'); return; }
    setSettingsSaving(true);
    try {
      const newSettings: InfluencerSettings = { commissionRate: rate, holdPeriodDays: hold };
      await saveInfluencerSettings(newSettings);
      setSettings(newSettings);
      toast.success('Settings saved');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setSettingsSaving(false);
    }
  }

  // ── Derived stats ─────────────────────────────────────────────────────────────

  const stats = {
    totalInfluencers: influencers.length,
    activeInfluencers: influencers.filter((i) => i.status === 'active').length,
    pendingTotal:   commissions.filter((c) => c.status === 'pending').reduce((s, c) => s + c.commissionAmount, 0),
    confirmedTotal: commissions.filter((c) => c.status === 'confirmed').reduce((s, c) => s + c.commissionAmount, 0),
    paidTotal:      commissions.filter((c) => c.status === 'paid').reduce((s, c) => s + c.commissionAmount, 0),
  };

  const filteredComms = commFilter === 'all'
    ? commissions
    : commissions.filter((c) => c.status === commFilter);

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Influencer Partner Programme</h2>
      </div>

      {/* Stats */}
      {!infLoading && !commLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            { label: 'Influencers',   value: `${stats.activeInfluencers} / ${stats.totalInfluencers}`, sub: 'active / total' },
            { label: 'Pending',       value: fmt(stats.pendingTotal),   sub: 'awaiting hold period' },
            { label: 'Confirmed',     value: fmt(stats.confirmedTotal), sub: 'ready to pay out' },
            { label: 'Paid Out',      value: fmt(stats.paidTotal),      sub: 'lifetime paid' },
            { label: 'Comm. Rate',    value: pct(settings.commissionRate), sub: `${settings.holdPeriodDays}d hold` },
          ].map((s) => (
            <div key={s.label} className="border border-[#E5E5E5] bg-white">
              <div className="px-4 py-3 border-b border-[#E5E5E5]">
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{s.label}</p>
              </div>
              <div className="px-4 py-4">
                <p className="text-lg font-bold tracking-tighter text-[#0A0A0A] truncate">{s.value}</p>
                <p className="text-[10px] text-[#AAAAAA] mt-0.5">{s.sub}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-[#E5E5E5]">
        {([
          { id: 'influencers',  label: 'Influencers' },
          { id: 'commissions',  label: `Commissions${commissions.filter((c) => c.status === 'confirmed').length > 0 ? ` (${commissions.filter((c) => c.status === 'confirmed').length} ready)` : ''}` },
          { id: 'settings',     label: 'Settings' },
        ] as { id: Tab; label: string }[]).map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-5 py-3 text-[10px] font-bold uppercase tracking-widest border-b-2 transition-colors -mb-px ${
              tab === id ? 'border-black text-[#0A0A0A]' : 'border-transparent text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Influencers tab ────────────────────────────────────────────────────── */}
      {tab === 'influencers' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => { setShowAddForm((v) => !v); setEditId(null); }}>
              {showAddForm ? 'Cancel' : '+ Add Influencer'}
            </Button>
          </div>

          {showAddForm && (
            <InfluencerForm
              onSave={handleAddInfluencer}
              onCancel={() => setShowAddForm(false)}
              saving={addSaving}
            />
          )}

          {infLoading ? (
            <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center text-sm text-[#737373]">Loading…</div>
          ) : influencers.length === 0 ? (
            <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center text-sm text-[#737373]">
              No influencers yet. Add one above.
            </div>
          ) : (
            <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
              {influencers.map((inf) => (
                <div key={inf.id} className="px-5 py-4 space-y-3">
                  {editId === inf.id ? (
                    <InfluencerForm
                      initial={{ name: inf.name, email: inf.email, phone: inf.phone ?? '', bankName: inf.bankName, bankAccountNumber: inf.bankAccountNumber, bankAccountName: inf.bankAccountName }}
                      onSave={(form) => handleEditInfluencer(inf.id, form)}
                      onCancel={() => setEditId(null)}
                      saving={editSaving}
                    />
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-[#0A0A0A]">{inf.name}</p>
                          <Badge variant={inf.status === 'active' ? 'active' : 'neutral'}>{inf.status}</Badge>
                        </div>
                        <p className="text-[11px] text-[#737373]">{inf.email}{inf.phone ? ` · ${inf.phone}` : ''}</p>

                        {/* Referral code + link */}
                        <div className="flex items-center gap-2 flex-wrap mt-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Code:</span>
                          <code className="text-[11px] font-mono bg-[#F5F5F5] border border-[#E5E5E5] px-2 py-0.5">{inf.referralCode}</code>
                          <a
                            href={`${BASE_URL}/vendor/register?ref=${inf.referralCode}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] underline transition-colors"
                          >
                            ↗ Link
                          </a>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(`${BASE_URL}/vendor/register?ref=${inf.referralCode}`);
                              toast.success('Link copied');
                            }}
                            className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors border border-[#E5E5E5] px-2 py-0.5 hover:border-black"
                          >
                            Copy Link
                          </button>
                        </div>

                        {/* Bank details */}
                        {inf.bankName && (
                          <p className="text-[10px] text-[#AAAAAA]">
                            Payout: {inf.bankName} · {inf.bankAccountNumber} · {inf.bankAccountName}
                          </p>
                        )}

                        {/* Commission summary */}
                        {(() => {
                          const infComms = commissions.filter((c) => c.influencerId === inf.id);
                          const pending   = infComms.filter((c) => c.status === 'pending').reduce((s, c) => s + c.commissionAmount, 0);
                          const confirmed = infComms.filter((c) => c.status === 'confirmed').reduce((s, c) => s + c.commissionAmount, 0);
                          const paid      = infComms.filter((c) => c.status === 'paid').reduce((s, c) => s + c.commissionAmount, 0);
                          if (infComms.length === 0) return null;
                          return (
                            <p className="text-[10px] text-[#737373]">
                              Commissions — pending: {fmt(pending)} · confirmed: {fmt(confirmed)} · paid: {fmt(paid)}
                            </p>
                          );
                        })()}

                        <p className="text-[10px] text-[#AAAAAA]">Joined {formatDate(inf.createdAt)}</p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => { setEditId(inf.id); setShowAddForm(false); }}
                          className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] border border-[#E5E5E5] hover:border-black px-3 py-1.5 transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleStatus(inf)}
                          disabled={!!togglingId}
                          className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 border transition-colors disabled:opacity-40 ${
                            inf.status === 'active'
                              ? 'border-red-300 text-red-600 hover:border-red-500'
                              : 'border-green-300 text-green-700 hover:border-green-500'
                          }`}
                        >
                          {togglingId === inf.id ? '…' : inf.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Commissions tab ───────────────────────────────────────────────────── */}
      {tab === 'commissions' && (
        <div className="space-y-4">
          {/* Filter */}
          <div className="flex gap-0 border border-[#E5E5E5] bg-white w-fit overflow-x-auto">
            {(['all', 'pending', 'confirmed', 'paid', 'voided'] as CommissionFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setCommFilter(f)}
                className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 whitespace-nowrap transition-colors ${
                  commFilter === f ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
                }`}
              >
                {f === 'all' ? `All (${commissions.length})` : `${f} (${commissions.filter((c) => c.status === f).length})`}
              </button>
            ))}
          </div>

          {commLoading ? (
            <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center text-sm text-[#737373]">Loading…</div>
          ) : filteredComms.length === 0 ? (
            <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center text-sm text-[#737373]">No commissions found.</div>
          ) : (
            <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
              {filteredComms.map((comm) => {
                const inf = influencers.find((i) => i.id === comm.influencerId);
                return (
                  <div key={comm.id} className="px-5 py-4 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-[#0A0A0A]">{comm.storeName}</p>
                          <Badge variant={STATUS_BADGE[comm.status]}>{comm.status}</Badge>
                        </div>
                        <p className="text-[11px] text-[#737373]">
                          Influencer: <strong>{inf?.name ?? comm.influencerEmail}</strong> · Vendor: {comm.vendorEmail}
                        </p>
                        <p className="text-[11px] text-[#737373] capitalize">
                          Plan: {comm.planId} · List: {fmt(comm.planListPrice)}
                          {comm.discountAmount > 0 && ` · Discount: −${fmt(comm.discountAmount)}`}
                          {' · '}Net paid: {fmt(comm.netAmountPaid)}
                        </p>
                        <p className="text-[11px] font-bold text-[#0A0A0A]">
                          Commission: {fmt(comm.commissionAmount)} ({pct(comm.commissionRate)} of net)
                        </p>
                        <p className="text-[10px] text-[#AAAAAA]">
                          Created {formatDate(comm.createdAt)}
                          {comm.status === 'pending' && ` · Hold until ${comm.holdUntil?.toDate ? comm.holdUntil.toDate().toLocaleDateString('en-NG') : '—'}`}
                          {comm.confirmedAt && ` · Confirmed ${formatDate(comm.confirmedAt)}`}
                          {comm.paidAt && ` · Paid ${formatDate(comm.paidAt)}`}
                        </p>
                        {comm.paystackReference && (
                          <p className="text-[10px] text-[#AAAAAA] font-mono">Ref: {comm.paystackReference}</p>
                        )}
                        {comm.subscriptionRequestId && (
                          <p className="text-[10px] text-[#AAAAAA] font-mono">Bank transfer req: {comm.subscriptionRequestId.slice(0, 12)}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                        {comm.status === 'confirmed' && (
                          <Button
                            size="sm"
                            onClick={() => markPaid(comm)}
                            loading={actionCommId === comm.id}
                          >
                            Mark Paid
                          </Button>
                        )}
                        {(comm.status === 'pending' || comm.status === 'confirmed') && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => voidCommission(comm)}
                            loading={actionCommId === comm.id}
                          >
                            Void
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Settings tab ──────────────────────────────────────────────────────── */}
      {tab === 'settings' && (
        <div className="max-w-lg">
          {settingsLoading ? (
            <div className="text-sm text-[#737373]">Loading…</div>
          ) : (
            <form onSubmit={handleSaveSettings} className="border border-[#E5E5E5] bg-white">
              <div className="px-6 py-5 border-b border-[#E5E5E5]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Commission Settings</p>
                <p className="text-[11px] text-[#737373] mt-1">
                  These values apply to all new commissions from the moment they are saved.
                  Existing commission records keep the rate that was active when they were created.
                </p>
              </div>
              <div className="px-6 py-5 space-y-5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                    Commission Rate (%)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="100"
                      step="0.1"
                      value={rateInput}
                      onChange={(e) => setRateInput(e.target.value)}
                      className="w-28 border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                      required
                    />
                    <span className="text-sm text-[#737373]">%</span>
                  </div>
                  <p className="text-[11px] text-[#737373]">
                    Applied to the net amount the vendor actually pays (after any promo discount).
                    Current effective rate: <strong>{pct(settings.commissionRate)}</strong>
                  </p>
                  <div className="bg-[#F5F5F5] border border-[#E5E5E5] px-4 py-3 text-[11px] text-[#737373] space-y-1">
                    <p className="font-bold text-[#0A0A0A]">Example with current rate ({pct(parseFloat(rateInput) / 100 || settings.commissionRate)})</p>
                    <p>Growth plan (₦8,999), no discount → commission = {fmt(8999 * (parseFloat(rateInput) / 100 || settings.commissionRate))}</p>
                    <p>Growth plan with 30%-off voucher → vendor pays ₦6,299.30 → commission = {fmt(6299.30 * (parseFloat(rateInput) / 100 || settings.commissionRate))}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                    Hold Period (days)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={holdInput}
                      onChange={(e) => setHoldInput(e.target.value)}
                      className="w-28 border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                      required
                    />
                    <span className="text-sm text-[#737373]">days</span>
                  </div>
                  <p className="text-[11px] text-[#737373]">
                    A commission stays &ldquo;pending&rdquo; for this many days after the payment.
                    If no refund occurs, it automatically moves to &ldquo;confirmed&rdquo; and becomes eligible for payout.
                    Void a pending commission manually if a refund or chargeback is issued within the hold period.
                    Current: <strong>{settings.holdPeriodDays} days</strong>
                  </p>
                </div>
              </div>
              <div className="px-6 py-5 border-t border-[#E5E5E5]">
                <Button type="submit" loading={settingsSaving}>Save Settings</Button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
