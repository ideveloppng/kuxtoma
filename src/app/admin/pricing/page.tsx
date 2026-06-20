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
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Pricing Plans</h2>
          <p className="text-sm text-[#737373] mt-1">Edit plan names, prices, and features. Changes are reflected on the homepage and vendor portal.</p>
        </div>
        <Button onClick={handleSave} loading={saving}>Save Plans</Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="border border-[#E5E5E5] h-80 animate-pulse bg-[#F5F5F5]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((plan) => {
            const dark = plan.highlight;
            const base = dark ? 'text-white' : 'text-[#0A0A0A]';
            const muted = dark ? 'text-white/50' : 'text-[#737373]';
            const borderCol = dark ? 'border-white/20' : 'border-[#E5E5E5]';
            const inputCls = `bg-transparent border-b focus:outline-none pb-1 w-full ${base} ${borderCol}`;

            return (
              <div key={plan.id} className={`border p-5 space-y-4 ${dark ? 'border-accent bg-accent' : 'border-[#E5E5E5] bg-white'}`}>
                <div className="flex items-center justify-between">
                  <p className={`text-[9px] font-bold uppercase tracking-widest ${muted}`}>{plan.id}</p>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={plan.isActive}
                      onChange={(e) => setPlanField(plan.id, 'isActive', e.target.checked)}
                      className="accent-black"
                    />
                    <span className={`text-[9px] font-bold uppercase tracking-widest ${muted}`}>Active</span>
                  </label>
                </div>

                <input
                  value={plan.name}
                  onChange={(e) => setPlanField(plan.id, 'name', e.target.value)}
                  className={`text-lg font-bold ${inputCls}`}
                  placeholder="Plan name"
                />

                <div className="flex items-baseline gap-2">
                  <input
                    value={plan.price}
                    onChange={(e) => setPlanField(plan.id, 'price', e.target.value)}
                    className={`text-2xl font-bold w-28 ${inputCls}`}
                    placeholder="Price"
                  />
                  <input
                    value={plan.period}
                    onChange={(e) => setPlanField(plan.id, 'period', e.target.value)}
                    className={`text-sm w-24 ${dark ? 'text-white/50' : 'text-[#737373]'} ${borderCol} bg-transparent border-b focus:outline-none pb-1`}
                    placeholder="/ month"
                  />
                </div>

                <div>
                  <p className={`text-[9px] font-bold uppercase tracking-widest mb-1.5 ${muted}`}>Features (one per line)</p>
                  <textarea
                    value={plan.features.join('\n')}
                    onChange={(e) => setPlanField(plan.id, 'features', e.target.value.split('\n'))}
                    rows={7}
                    className={`w-full text-sm bg-transparent border p-2 resize-none focus:outline-none ${dark ? 'text-white/80 border-white/20' : 'text-[#737373] border-[#E5E5E5]'}`}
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
