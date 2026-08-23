'use client';

import { useEffect, useState } from 'react';
import {
  getPlanPromos, createPlanPromo, updatePlanPromo, deletePlanPromo,
} from '../../../lib/firestore';
import type { PlanPromo } from '../../../lib/types';
import { Input } from '../../../components/Input';
import Button from '../../../components/Button';
import Badge from '../../../components/Badge';
import { formatDate } from '../../../lib/firestore';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../components/ConfirmProvider';

const PLANS = ['growth', 'premium', 'enterprise'];

const EMPTY_FORM = {
  code: '',
  description: '',
  type: 'percentage' as 'percentage' | 'fixed',
  value: '',
  applicablePlans: [] as string[],
  maxUses: '',
  expiresAt: '',
  isActive: true,
};

function PromoForm({
  onSaved,
  onCancel,
}: {
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  function set(field: keyof typeof EMPTY_FORM, value: unknown) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function togglePlan(plan: string) {
    setForm((prev) => ({
      ...prev,
      applicablePlans: prev.applicablePlans.includes(plan)
        ? prev.applicablePlans.filter((p) => p !== plan)
        : [...prev.applicablePlans, plan],
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.code.trim()) { toast.error('Code is required'); return; }
    const value = parseFloat(form.value);
    if (isNaN(value) || value <= 0) { toast.error('Value must be a positive number'); return; }
    if (form.type === 'percentage' && value > 100) { toast.error('Percentage cannot exceed 100'); return; }

    setSaving(true);
    try {
      await createPlanPromo({
        code:            form.code.toUpperCase().trim(),
        description:     form.description.trim() || undefined,
        type:            form.type,
        value,
        applicablePlans: form.applicablePlans,
        maxUses:         form.maxUses ? parseInt(form.maxUses) : undefined,
        expiresAt:       form.expiresAt ? new Date(form.expiresAt) as unknown as import('../../../lib/types').PlanPromo['expiresAt'] : undefined,
        isActive:        true,
      });
      toast.success('Promo code created');
      onSaved();
    } catch {
      toast.error('Failed to create promo code');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border border-[#E5E5E5] bg-white">
      <div className="px-6 py-5 border-b border-[#E5E5E5]">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">New Promo Code</p>
      </div>
      <div className="px-6 py-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Code"
            placeholder="e.g. LAUNCH50"
            value={form.code}
            onChange={(e) => set('code', e.target.value.toUpperCase())}
            required
          />
          <Input
            label="Description (optional)"
            placeholder="e.g. 50% off first upgrade"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1.5 block">Discount Type</label>
            <select
              value={form.type}
              onChange={(e) => set('type', e.target.value)}
              className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white text-[#0A0A0A] focus:outline-none focus:border-black"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (₦)</option>
            </select>
          </div>
          <Input
            label={form.type === 'percentage' ? 'Discount %' : 'Discount ₦'}
            placeholder={form.type === 'percentage' ? '50' : '5000'}
            type="number"
            min="1"
            max={form.type === 'percentage' ? '100' : undefined}
            value={form.value}
            onChange={(e) => set('value', e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Max Uses (leave blank for unlimited)"
            placeholder="e.g. 100"
            type="number"
            min="1"
            value={form.maxUses}
            onChange={(e) => set('maxUses', e.target.value)}
          />
          <Input
            label="Expires On (leave blank = never)"
            type="date"
            value={form.expiresAt}
            onChange={(e) => set('expiresAt', e.target.value)}
          />
        </div>

        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Applicable Plans (none selected = all plans)</p>
          <div className="flex gap-2 flex-wrap">
            {PLANS.map((plan) => (
              <button
                key={plan}
                type="button"
                onClick={() => togglePlan(plan)}
                className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest border transition-colors ${
                  form.applicablePlans.includes(plan)
                    ? 'bg-accent text-white border-accent'
                    : 'bg-white text-[#737373] border-[#E5E5E5] hover:border-accent hover:text-[#0A0A0A]'
                }`}
              >
                {plan}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-6 py-5 border-t border-[#E5E5E5] flex items-center gap-3">
        <Button type="submit" loading={saving}>Create Code</Button>
        <button type="button" onClick={onCancel}
          className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function AdminPlanPromosPage() {
  const [promos, setPromos]     = useState<PlanPromo[]>([]);
  const [loading, setLoading]   = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const confirmDialog = useConfirm();

  async function load() {
    setLoading(true);
    try {
      setPromos(await getPlanPromos());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleToggle(promo: PlanPromo) {
    setTogglingId(promo.id);
    try {
      await updatePlanPromo(promo.id, { isActive: !promo.isActive });
      setPromos((prev) => prev.map((p) => p.id === promo.id ? { ...p, isActive: !p.isActive } : p));
      toast.success(promo.isActive ? 'Code deactivated' : 'Code activated');
    } catch {
      toast.error('Failed to update');
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete(promo: PlanPromo) {
    const ok = await confirmDialog({ title: 'Delete Promo Code', message: `Delete promo code "${promo.code}"? This cannot be undone.`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeletingId(promo.id);
    try {
      await deletePlanPromo(promo.id);
      setPromos((prev) => prev.filter((p) => p.id !== promo.id));
      toast.success('Code deleted');
    } catch {
      toast.error('Failed to delete');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Plan Promo Codes</h2>
          <p className="text-sm text-[#737373] mt-1">Create discount codes vendors can apply when upgrading their plan.</p>
        </div>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="bg-accent text-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors flex-shrink-0"
          >
            + New Code
          </button>
        )}
      </div>

      {showForm && (
        <PromoForm
          onSaved={() => { setShowForm(false); load(); }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {loading ? (
        <div className="border border-[#E5E5E5] bg-white px-5 py-12 text-center text-sm text-[#737373]">Loading...</div>
      ) : promos.length === 0 ? (
        <div className="border border-[#E5E5E5] bg-white px-5 py-12 text-center">
          <p className="text-sm text-[#737373]">No promo codes yet. Create one to offer discounts on plan upgrades.</p>
        </div>
      ) : (
        <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
          {promos.map((promo) => (
            <div key={promo.id} className="px-5 py-4 flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <p className="text-sm font-bold font-mono text-[#0A0A0A]">{promo.code}</p>
                  <Badge variant={promo.isActive ? 'active' : 'neutral'}>
                    {promo.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                {promo.description && (
                  <p className="text-[11px] text-[#737373] mb-1">{promo.description}</p>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[10px] text-[#737373] font-bold uppercase tracking-widest">
                  <span>
                    {promo.type === 'percentage' ? `${promo.value}% off` : `₦${promo.value.toLocaleString()} off`}
                  </span>
                  <span>
                    {promo.usedCount} used{promo.maxUses ? ` / ${promo.maxUses} max` : ''}
                  </span>
                  {promo.applicablePlans.length > 0 && (
                    <span>{promo.applicablePlans.join(', ')}</span>
                  )}
                  {promo.expiresAt && (
                    <span>Expires {formatDate(promo.expiresAt)}</span>
                  )}
                  <span className="text-[#AAAAAA]">Created {formatDate(promo.createdAt)}</span>
                </div>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <button
                  onClick={() => handleToggle(promo)}
                  disabled={togglingId === promo.id}
                  className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors disabled:opacity-40"
                >
                  {promo.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  onClick={() => handleDelete(promo)}
                  disabled={deletingId === promo.id}
                  className="text-[10px] font-bold uppercase tracking-widest text-red-500 hover:text-red-700 transition-colors disabled:opacity-40"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
