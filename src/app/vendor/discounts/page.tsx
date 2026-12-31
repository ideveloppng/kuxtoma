'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId,
  getDiscountCodes,
  createDiscountCode,
  updateDiscountCode,
  deleteDiscountCode,
} from '../../../lib/firestore';
import type { Store, DiscountCode } from '../../../lib/types';
import Button from '../../../components/Button';
import { Input } from '../../../components/Input';
import Stats from '../../../components/dash/Stats';
import { IconCart, IconClock, IconStar, IconTag } from '../../../components/vendor/icons';
import Badge from '../../../components/Badge';
import { formatCurrency, formatDate } from '../../../lib/firestore';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../components/ConfirmProvider';
import { Timestamp } from 'firebase/firestore';

const emptyForm = {
  code: '', type: 'percentage' as 'percentage' | 'fixed', value: '',
  minOrderAmount: '', maxUses: '', expiresAt: '',
};

export default function VendorDiscountsPage() {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const [store, setStore]     = useState<Store | null>(null);
  const [codes, setCodes]     = useState<DiscountCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm]       = useState(emptyForm);
  const [adding, setAdding]   = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) setCodes(await getDiscountCodes(s.id));
    }).catch(() => {}).finally(() => setLoading(false));
  }, [user]);

  function setF(field: string, value: string) {
    setForm((p) => ({ ...p, [field]: value }));
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    const code = form.code.trim().toUpperCase();
    if (!code || !form.value) return;
    if (codes.some((c) => c.code === code)) {
      toast.error('A code with this name already exists');
      return;
    }
    setAdding(true);
    try {
      const data: Omit<DiscountCode, 'id' | 'storeId' | 'usedCount' | 'createdAt'> = {
        code,
        type: form.type,
        value: parseFloat(form.value),
        isActive: true,
        minOrderAmount: form.minOrderAmount ? parseFloat(form.minOrderAmount) : undefined,
        maxUses: form.maxUses ? parseInt(form.maxUses, 10) : undefined,
        expiresAt: form.expiresAt
          ? Timestamp.fromDate(new Date(form.expiresAt))
          : undefined,
      };
      const id = await createDiscountCode(store.id, data);
      setCodes((prev) => [{ id, storeId: store.id, usedCount: 0, createdAt: null as never, ...data, code } as DiscountCode, ...prev]);
      setForm(emptyForm);
      toast.success(`Code "${code}" created`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create code');
    } finally {
      setAdding(false);
    }
  }

  async function toggleActive(c: DiscountCode) {
    if (!store) return;
    setTogglingId(c.id);
    try {
      await updateDiscountCode(store.id, c.id, { isActive: !c.isActive });
      setCodes((prev) => prev.map((x) => x.id === c.id ? { ...x, isActive: !x.isActive } : x));
    } catch {
      toast.error('Failed to update');
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete(c: DiscountCode) {
    if (!store) return;
    const ok = await confirmDialog({ title: 'Delete Discount Code', message: `Delete code "${c.code}"?`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeletingId(c.id);
    try {
      await deleteDiscountCode(store.id, c.id);
      setCodes((prev) => prev.filter((x) => x.id !== c.id));
      toast.success(`"${c.code}" deleted`);
    } catch {
      toast.error('Failed to delete');
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  const state = (c: DiscountCode) => {
    if (c.expiresAt && c.expiresAt.toDate() < new Date()) return 'Expired';
    if (c.maxUses !== undefined && c.usedCount >= c.maxUses) return 'Used up';
    return c.isActive ? 'Active' : 'Off';
  };
  const working = codes.filter((c) => state(c) === 'Active');
  const best = [...codes].sort((a, b) => b.usedCount - a.usedCount)[0];
  const draft = parseFloat(form.value) || 0;

  return (
    <div className="w-full space-y-4">
      <div>
        <h1 className="kd-title">Discount Codes</h1>
        <p className="mt-1 text-sm text-muted">Active codes appear on your storefront and can be applied at checkout.</p>
      </div>

      <Stats
        items={[
          { label: 'Active', value: working.length, sub: `Of ${codes.length} in all`, icon: <IconTag size={19} />, tone: 'green' },
          { label: 'Times used', value: codes.reduce((n, c) => n + c.usedCount, 0), sub: 'All codes together', icon: <IconCart size={19} />, tone: 'blue' },
          { label: 'Most used', value: best?.usedCount ? best.code : '—', sub: best?.usedCount ? `Used ${best.usedCount} times` : 'None used yet', icon: <IconStar size={19} />, tone: 'violet' },
          { label: 'Not working', value: codes.length - working.length, sub: 'Off, expired or used up', icon: <IconClock size={19} />, tone: 'amber' },
        ]}
      />

      <div className="kd-two is-even">
        <section className="kd-card">
          <div className="kd-card-head"><h2>Your codes</h2></div>
          {codes.length === 0 ? (
            <p className="px-6 pb-10 pt-4 text-muted">No discount codes yet. Make your first one with the form.</p>
          ) : (
            <ul className="kd-codes">
              {codes.map((c) => {
                const now = state(c);
                const locked = now === 'Expired' || now === 'Used up';
                return (
                  <li key={c.id} className={now === 'Active' ? '' : 'is-off'}>
                    <p className="kd-cut"><b>{c.type === 'percentage' ? `${c.value}%` : formatCurrency(c.value).replace(/\.00$/, '')}</b>off</p>
                    <div>
                      <h3>{c.code} <Badge variant={now === 'Active' ? 'active' : 'neutral'}>{now}</Badge></h3>
                      <p>
                        {c.minOrderAmount ? `Orders from ${formatCurrency(c.minOrderAmount)}` : 'Any order'}
                        {c.expiresAt ? `, ${now === 'Expired' ? 'ended' : 'until'} ${formatDate(c.expiresAt)}` : ''}
                      </p>
                      <p>Used {c.usedCount}{c.maxUses !== undefined ? ` of ${c.maxUses}` : ''} times</p>
                      {c.maxUses !== undefined && <span className="kd-used"><span style={{ width: `${Math.min(100, (c.usedCount / c.maxUses) * 100)}%` }} /></span>}
                    </div>
                    <div className="kd-code-actions">
                      {!locked && (
                        <Button size="sm" variant="secondary" onClick={() => toggleActive(c)} disabled={!!togglingId} loading={togglingId === c.id}>
                          {c.isActive ? 'Turn off' : 'Turn on'}
                        </Button>
                      )}
                      <Button size="sm" variant="destructive" onClick={() => handleDelete(c)} loading={deletingId === c.id}>Delete</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <form onSubmit={handleAdd} className="kd-card">
          <div className="kd-card-head"><h2>New code</h2></div>
          <div className="kd-newcode">
            <div className="kd-ticket" aria-hidden="true">
              <b>{form.type === 'percentage' ? `${draft}%` : formatCurrency(draft).replace(/\.00$/, '')} off</b>
              <span>{form.code || 'YOURCODE'}</span>
            </div>
            <div role="group" aria-label="Kind of discount" className="kd-kind">
              {(['percentage', 'fixed'] as const).map((t) => (
                <button key={t} type="button" aria-pressed={form.type === t} onClick={() => setF('type', t)}>{t === 'percentage' ? 'Percent' : 'Naira'}</button>
              ))}
            </div>
            <Input
              label="Code"
              type="text"
              required
              placeholder="e.g. SUMMER20"
              value={form.code}
              onChange={(e) => setF('code', e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
            <Input
              label={`Value ${form.type === 'percentage' ? '(%)' : '(₦)'}`}
              type="number"
              required
              min="1"
              max={form.type === 'percentage' ? 100 : undefined}
              step={form.type === 'percentage' ? 1 : 0.01}
              placeholder={form.type === 'percentage' ? '20' : '500'}
              value={form.value}
              onChange={(e) => setF('value', e.target.value)}
            />
            <Input
              label="Smallest order (₦), optional"
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 5000"
              value={form.minOrderAmount}
              onChange={(e) => setF('minOrderAmount', e.target.value)}
            />
            <Input
              label="How many times, optional"
              type="number"
              min="1"
              step="1"
              placeholder="Unlimited"
              value={form.maxUses}
              onChange={(e) => setF('maxUses', e.target.value)}
            />
            <Input
              label="Last day, optional"
              type="date"
              min={new Date().toISOString().split('T')[0]}
              value={form.expiresAt}
              onChange={(e) => setF('expiresAt', e.target.value)}
            />
            <Button type="submit" loading={adding} disabled={!form.code.trim() || !form.value}>Create Code</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
