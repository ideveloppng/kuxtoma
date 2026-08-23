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

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Discount Codes</h2>
        <p className="text-sm text-[#737373] mt-1">
          Active codes appear on your storefront and can be applied at checkout.
        </p>
      </div>

      {/* Add code form */}
      <form onSubmit={handleAdd} className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Create Code</p>
        </div>
        <div className="px-5 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Code <span className="text-red-500">*</span></label>
              <input
                type="text"
                required
                placeholder="e.g. SUMMER20"
                value={form.code}
                onChange={(e) => setF('code', e.target.value.toUpperCase())}
                className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] font-mono uppercase focus:outline-none focus:border-black"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Type <span className="text-red-500">*</span></label>
              <select
                value={form.type}
                onChange={(e) => setF('type', e.target.value)}
                className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed amount (₦)</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                Value <span className="text-red-500">*</span>
                <span className="text-[#737373] normal-case font-normal tracking-normal ml-1">
                  {form.type === 'percentage' ? '(%)' : '(₦)'}
                </span>
              </label>
              <input
                type="number"
                required
                min="1"
                max={form.type === 'percentage' ? 100 : undefined}
                step={form.type === 'percentage' ? 1 : 0.01}
                placeholder={form.type === 'percentage' ? '20' : '500'}
                value={form.value}
                onChange={(e) => setF('value', e.target.value)}
                className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                Min Order (₦) <span className="text-[#737373] normal-case font-normal tracking-normal">(opt)</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 5000"
                value={form.minOrderAmount}
                onChange={(e) => setF('minOrderAmount', e.target.value)}
                className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                Max Uses <span className="text-[#737373] normal-case font-normal tracking-normal">(opt)</span>
              </label>
              <input
                type="number"
                min="1"
                step="1"
                placeholder="Unlimited"
                value={form.maxUses}
                onChange={(e) => setF('maxUses', e.target.value)}
                className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                Expires <span className="text-[#737373] normal-case font-normal tracking-normal">(opt)</span>
              </label>
              <input
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={form.expiresAt}
                onChange={(e) => setF('expiresAt', e.target.value)}
                className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
              />
            </div>
          </div>
        </div>
        <div className="px-5 py-4 border-t border-[#E5E5E5]">
          <Button type="submit" loading={adding} disabled={!form.code.trim() || !form.value}>
            Create Code
          </Button>
        </div>
      </form>

      {/* Code list */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Your Codes</p>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
            {codes.length} total
          </span>
        </div>

        {codes.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-[#737373]">No discount codes yet. Create one above.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {codes.map((c) => {
              const expired = c.expiresAt ? c.expiresAt.toDate() < new Date() : false;
              const exhausted = c.maxUses !== undefined && c.usedCount >= c.maxUses;
              const effectivelyInactive = !c.isActive || expired || exhausted;
              return (
                <div key={c.id} className="px-5 py-4 flex items-start justify-between gap-4">
                  {/* Left: code + details */}
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-sm text-[#0A0A0A] tracking-wider">{c.code}</p>
                    <p className="text-sm text-[#0A0A0A] mt-0.5">{discountLabel(c)}</p>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1.5">
                      {c.minOrderAmount && (
                        <span className="text-[11px] text-[#737373]">min {formatCurrency(c.minOrderAmount)}</span>
                      )}
                      <span className="text-[11px] text-[#737373]">
                        {c.usedCount} / {c.maxUses !== undefined ? c.maxUses : '∞'} uses
                      </span>
                      {c.expiresAt && (
                        <span className="text-[11px] text-[#737373]">
                          {expired ? 'expired' : `expires ${formatDate(c.expiresAt)}`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: status + delete */}
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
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
