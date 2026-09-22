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

  function discountLabel(c: DiscountCode) {
    return c.type === 'percentage' ? `${c.value}% off` : `${formatCurrency(c.value)} off`;
  }

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="w-full max-w-3xl space-y-6">
      <div>
        <p className="field-label mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Discount Codes</h2>
        <p className="mt-1 text-sm text-muted">
          Active codes appear on your storefront and can be applied at checkout.
        </p>
      </div>

      {/* Add code form */}
      <form onSubmit={handleAdd} className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-5 py-4">
          <p className="field-label text-ink">Create Code</p>
        </div>
        <div className="space-y-4 px-5 py-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Code"
              type="text"
              required
              placeholder="e.g. SUMMER20"
              value={form.code}
              onChange={(e) => setF('code', e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
            <div className="flex flex-col gap-1.5">
              <label className="field-label text-ink">Type</label>
              <select
                value={form.type}
                onChange={(e) => setF('type', e.target.value)}
                className="rounded-ui border border-hairline bg-soft px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed amount (₦)</option>
              </select>
            </div>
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
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Min Order (₦), optional"
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 5000"
              value={form.minOrderAmount}
              onChange={(e) => setF('minOrderAmount', e.target.value)}
            />
            <Input
              label="Max Uses, optional"
              type="number"
              min="1"
              step="1"
              placeholder="Unlimited"
              value={form.maxUses}
              onChange={(e) => setF('maxUses', e.target.value)}
            />
            <Input
              label="Expires, optional"
              type="date"
              min={new Date().toISOString().split('T')[0]}
              value={form.expiresAt}
              onChange={(e) => setF('expiresAt', e.target.value)}
            />
          </div>
        </div>
        <div className="border-t border-hairline px-5 py-4">
          <Button type="submit" loading={adding} disabled={!form.code.trim() || !form.value}>
            Create Code
          </Button>
        </div>
      </form>

      {/* Code list */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <p className="field-label text-ink">Your Codes</p>
          <span className="field-label">
            {codes.length} total
          </span>
        </div>

        {codes.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-muted">No discount codes yet. Create one above.</p>
          </div>
        ) : (
          <div className="divide-y divide-hairline">
            {codes.map((c) => {
              const expired = c.expiresAt ? c.expiresAt.toDate() < new Date() : false;
              const exhausted = c.maxUses !== undefined && c.usedCount >= c.maxUses;
              const effectivelyInactive = !c.isActive || expired || exhausted;
              return (
                <div key={c.id} className="flex items-start justify-between gap-4 px-5 py-4">
                  {/* Left: code + details */}
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium tracking-wider text-ink">{c.code}</p>
                    <p className="mt-0.5 text-sm text-ink">{discountLabel(c)}</p>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5">
                      {c.minOrderAmount && (
                        <span className="text-[0.8125rem] text-muted">min {formatCurrency(c.minOrderAmount)}</span>
                      )}
                      <span className="text-[0.8125rem] text-muted">
                        {c.usedCount} / {c.maxUses !== undefined ? c.maxUses : '∞'} uses
                      </span>
                      {c.expiresAt && (
                        <span className="text-[0.8125rem] text-muted">
                          {expired ? 'expired' : `expires ${formatDate(c.expiresAt)}`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: status + delete */}
                  <div className="flex flex-shrink-0 flex-col items-end gap-2">
                    <button
                      onClick={() => toggleActive(c)}
                      disabled={!!togglingId || expired || exhausted}
                    >
                      <Badge variant={effectivelyInactive ? 'neutral' : 'active'}>
                        {expired ? 'Expired' : exhausted ? 'Exhausted' : c.isActive ? 'Active' : 'Off'}
                      </Badge>
                    </button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDelete(c)}
                      loading={deletingId === c.id}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
