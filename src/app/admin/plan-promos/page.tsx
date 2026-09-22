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
    <form onSubmit={handleSubmit} className="rounded-ui border border-hairline bg-page">
      <div className="border-b border-hairline px-6 py-5">
        <p className="field-label text-ink">New Promo Code</p>
      </div>
      <div className="space-y-4 px-6 py-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <label className="field-label mb-1.5 block">Discount Type</label>
            <select
              value={form.type}
              onChange={(e) => set('type', e.target.value)}
              className="w-full rounded-ui border border-hairline bg-page px-3 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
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
          <p className="field-label mb-2">Applicable Plans (none selected = all plans)</p>
          <div className="flex flex-wrap gap-2">
            {PLANS.map((plan) => (
              <button
                key={plan}
                type="button"
                onClick={() => togglePlan(plan)}
                className={`rounded-full border px-4 py-2 text-[0.75rem] font-medium capitalize transition-colors ${
                  form.applicablePlans.includes(plan)
                    ? 'border-accent bg-accent text-white'
                    : 'border-hairline bg-page text-muted hover:border-accent hover:text-ink'
                }`}
              >
                {plan}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-hairline px-6 py-5">
        <Button type="submit" loading={saving}>Create Code</Button>
        <button type="button" onClick={onCancel}
          className="text-[0.8125rem] font-medium text-muted transition-colors hover:text-ink">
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
          <p className="field-label mb-1">Admin</p>
          <h2 className="text-2xl font-medium tracking-tight text-ink">Plan Promo Codes</h2>
          <p className="mt-1 text-sm text-muted">Create discount codes vendors can apply when upgrading their plan.</p>
        </div>
        {!showForm && (
          <Button onClick={() => setShowForm(true)} className="flex-shrink-0">New Code</Button>
        )}
      </div>

      {showForm && (
        <PromoForm
          onSaved={() => { setShowForm(false); load(); }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {loading ? (
        <div className="rounded-ui border border-hairline bg-page px-5 py-12 text-center text-sm text-muted">Loading...</div>
      ) : promos.length === 0 ? (
        <div className="rounded-ui border border-hairline bg-page px-5 py-12 text-center">
          <p className="text-sm text-muted">No promo codes yet. Create one to offer discounts on plan upgrades.</p>
        </div>
      ) : (
        <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
          {promos.map((promo) => (
            <div key={promo.id} className="flex items-start justify-between gap-4 px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <p className="font-mono text-sm font-medium text-ink">{promo.code}</p>
                  <Badge variant={promo.isActive ? 'active' : 'neutral'}>
                    {promo.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                {promo.description && (
                  <p className="mb-1 text-[0.8125rem] text-muted">{promo.description}</p>
                )}
                <div className="field-label flex flex-wrap gap-x-4 gap-y-0.5">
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
                  <span className="text-muted">Created {formatDate(promo.createdAt)}</span>
                </div>
              </div>
              <div className="flex flex-shrink-0 items-center gap-3">
                <button
                  onClick={() => handleToggle(promo)}
                  disabled={togglingId === promo.id}
                  className="text-[0.8125rem] font-medium text-muted transition-colors hover:text-ink disabled:opacity-40"
                >
                  {promo.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  onClick={() => handleDelete(promo)}
                  disabled={deletingId === promo.id}
                  className="text-[0.8125rem] font-medium text-danger-strong transition-colors hover:opacity-80 disabled:opacity-40"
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
