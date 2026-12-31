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
    <div className="w-full space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="kd-title">Pricing Plans</h1>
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
            const muted = dark ? 'text-white' : 'text-muted';
            const inputCls = `kd-plan-field ${dark ? 'is-dark' : ''}`;

            return (
              <div key={plan.id} className={`kd-price-card space-y-4 rounded-ui border p-5 ${dark ? 'border-transparent bg-[#37319a]' : 'border-hairline bg-page'}`}>
                <div className="flex items-center justify-between">
                  <p className={`text-[0.6875rem] font-medium uppercase tracking-[0.14em] ${muted}`}>{plan.id}</p>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={plan.isActive}
                      onChange={(e) => setPlanField(plan.id, 'isActive', e.target.checked)}
                      className="kd-switch"
                    />
                    <span className={`text-[0.6875rem] font-medium uppercase tracking-[0.14em] ${muted}`}>Active</span>
                  </label>
                </div>

                <input
                  value={plan.name}
                  onChange={(e) => setPlanField(plan.id, 'name', e.target.value)}
                  aria-label="Plan name"
                  className={inputCls}
                  placeholder="Plan name"
                />

                <div className="grid gap-2">
                  <input
                    value={plan.price}
                    onChange={(e) => setPlanField(plan.id, 'price', e.target.value)}
                    aria-label="Price"
                    className={`is-price ${inputCls}`}
                    placeholder="Price"
                  />
                  <input
                    value={plan.period}
                    onChange={(e) => setPlanField(plan.id, 'period', e.target.value)}
                    aria-label="How often"
                    className={inputCls}
                    placeholder="/ month"
                  />
                </div>

                <div>
                  <p className={`mb-1.5 text-[0.6875rem] font-medium uppercase tracking-[0.14em] ${muted}`}>Features (one per line)</p>
                  <textarea
                    value={plan.features.join('\n')}
                    onChange={(e) => setPlanField(plan.id, 'features', e.target.value.split('\n'))}
                    rows={7}
                    className={`w-full resize-none rounded-ui border p-3 text-sm focus:outline-none ${dark ? 'border-transparent' : 'text-muted border-hairline'}`}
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
