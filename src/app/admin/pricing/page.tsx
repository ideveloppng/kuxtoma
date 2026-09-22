'use client';

import { useEffect, useState } from 'react';
import { getPlatformPlans, savePlatformPlans } from '../../../lib/firestore';
import type { PlanDefinition } from '../../../lib/types';
import { DEFAULT_PLANS } from '../../../lib/planDefaults';
import Button from '../../../components/Button';
import toast from 'react-hot-toast';

export default function AdminPricingPage() {
  const [plans, setPlans] = useState<PlanDefinition[]>(DEFAULT_PLANS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPlatformPlans().then((saved) => {
      if (saved) {
        // Merge: ensure all DEFAULT plan IDs are present (handles newly added plans)
        const merged = DEFAULT_PLANS.map((def) => saved.find((s) => s.id === def.id) ?? def);
        setPlans(merged);
      }
      setLoading(false);
    });
  }, []);

  function setPlanField(planId: string, field: keyof PlanDefinition, value: string | boolean | string[]) {
    setPlans((prev) => prev.map((p) => p.id === planId ? { ...p, [field]: value } : p));
  }

  async function handleSave() {
    setSaving(true);
    try {
      await savePlatformPlans(plans);
      toast.success('Plans saved');
    } catch {
      toast.error('Failed to save plans');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="field-label mb-1">Admin</p>
          <h2 className="text-2xl font-medium tracking-tight text-ink">Pricing Plans</h2>
          <p className="mt-1 text-sm text-muted">Edit plan names, prices, and features. Changes are reflected on the homepage and vendor portal.</p>
        </div>
        <Button onClick={handleSave} loading={saving}>Save Plans</Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-80 animate-pulse rounded-ui border border-hairline bg-soft" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => {
            const dark = plan.highlight;
            const base = dark ? 'text-white' : 'text-ink';
            const muted = dark ? 'text-white/50' : 'text-muted';
            const borderCol = dark ? 'border-white/20' : 'border-hairline';
            const inputCls = `bg-transparent border-b focus:outline-none pb-1 w-full ${base} ${borderCol}`;

            return (
              <div key={plan.id} className={`space-y-4 rounded-ui border p-5 ${dark ? 'border-accent bg-accent' : 'border-hairline bg-page'}`}>
                <div className="flex items-center justify-between">
                  <p className={`text-[0.6875rem] font-medium uppercase tracking-[0.14em] ${muted}`}>{plan.id}</p>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={plan.isActive}
                      onChange={(e) => setPlanField(plan.id, 'isActive', e.target.checked)}
                      className="accent-ink"
                    />
                    <span className={`text-[0.6875rem] font-medium uppercase tracking-[0.14em] ${muted}`}>Active</span>
                  </label>
                </div>

                <input
                  value={plan.name}
                  onChange={(e) => setPlanField(plan.id, 'name', e.target.value)}
                  className={`text-lg font-medium ${inputCls}`}
                  placeholder="Plan name"
                />

                <div className="flex items-baseline gap-2">
                  <input
                    value={plan.price}
                    onChange={(e) => setPlanField(plan.id, 'price', e.target.value)}
                    className={`w-28 text-2xl font-medium tnum ${inputCls}`}
                    placeholder="Price"
                  />
                  <input
                    value={plan.period}
                    onChange={(e) => setPlanField(plan.id, 'period', e.target.value)}
                    className={`w-24 border-b bg-transparent pb-1 text-sm focus:outline-none ${dark ? 'text-white/50' : 'text-muted'} ${borderCol}`}
                    placeholder="/ month"
                  />
                </div>

                <div>
                  <p className={`mb-1.5 text-[0.6875rem] font-medium uppercase tracking-[0.14em] ${muted}`}>Features (one per line)</p>
                  <textarea
                    value={plan.features.join('\n')}
                    onChange={(e) => setPlanField(plan.id, 'features', e.target.value.split('\n'))}
                    rows={7}
                    className={`w-full resize-none rounded-ui border bg-transparent p-2 text-sm focus:outline-none ${dark ? 'text-white/80 border-white/20' : 'text-muted border-hairline'}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
