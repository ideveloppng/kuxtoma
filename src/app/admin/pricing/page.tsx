'use client';

import { useEffect, useState } from 'react';
import { getAllStores, updateStore, getPlatformPlans, savePlatformPlans } from '../../../lib/firestore';
import type { Store, PlanDefinition } from '../../../lib/types';
import Button from '../../../components/Button';
import Badge, { storeStatusBadge } from '../../../components/Badge';
import toast from 'react-hot-toast';

const DEFAULT_PLANS: PlanDefinition[] = [
  {
    id: 'starter',
    name: 'Starter',
    price: 'Free',
    period: 'forever',
    features: ['1 storefront', 'Up to 20 products', 'Bank transfer payments', 'Order management', 'Customer directory'],
    highlight: false,
    isActive: true,
  },
  {
    id: 'growth',
    name: 'Growth',
    price: '₦9,900',
    period: '/ month',
    features: ['Unlimited products', 'Online payments (Paystack / Stripe)', 'Priority vendor approval', 'Custom domain support', 'Analytics dashboard'],
    highlight: true,
    isActive: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    period: 'contact us',
    features: ['Multiple storefronts', 'Dedicated account manager', 'Custom integrations', 'SLA & uptime guarantee', 'White-label option'],
    highlight: false,
    isActive: true,
  },
];

const PLAN_STATUS_LABELS: Record<string, string> = {
  active: 'Active',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
};

const PLAN_STATUS_BADGE: Record<string, 'active' | 'warning' | 'error'> = {
  active: 'active',
  overdue: 'warning',
  cancelled: 'error',
};

export default function AdminPricingPage() {
  const [plans, setPlans] = useState<PlanDefinition[]>(DEFAULT_PLANS);
  const [plansLoading, setPlansLoading] = useState(true);
  const [savingPlans, setSavingPlans] = useState(false);

  const [stores, setStores] = useState<Store[]>([]);
  const [storesLoading, setStoresLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [vendorChanges, setVendorChanges] = useState<Record<string, Partial<Store>>>({});

  useEffect(() => {
    getPlatformPlans().then((p) => {
      if (p) setPlans(p);
      setPlansLoading(false);
    });
    getAllStores().then((s) => {
      setStores(s.filter((store) => store.status === 'approved'));
      setStoresLoading(false);
    });
  }, []);

  function setPlanField(planId: string, field: keyof PlanDefinition, value: string | boolean | string[]) {
    setPlans((prev) => prev.map((p) => p.id === planId ? { ...p, [field]: value } : p));
  }

  async function handleSavePlans() {
    setSavingPlans(true);
    try {
      await savePlatformPlans(plans);
      toast.success('Plans saved');
    } catch {
      toast.error('Failed to save plans');
    } finally {
      setSavingPlans(false);
    }
  }

  function setVendorChange(storeId: string, field: keyof Store, value: string) {
    setVendorChanges((prev) => ({ ...prev, [storeId]: { ...(prev[storeId] ?? {}), [field]: value } }));
  }

  async function saveVendorPlan(store: Store) {
    const changes = vendorChanges[store.id];
    if (!changes) return;
    setSavingId(store.id);
    try {
      await updateStore(store.id, changes as Partial<Store>);
      setStores((prev) => prev.map((s) => s.id === store.id ? { ...s, ...changes } : s));
      setVendorChanges((prev) => { const n = { ...prev }; delete n[store.id]; return n; });
      toast.success('Updated');
    } catch {
      toast.error('Failed to update');
    } finally {
      setSavingId(null);
    }
  }

  // Stats
  const planCounts = plans.reduce<Record<string, number>>((acc, p) => {
    acc[p.id] = stores.filter((s) => (s.plan ?? 'starter') === p.id).length;
    return acc;
  }, {});

  return (
    <div className="space-y-8 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Pricing & Plans</h2>
      </div>

      {/* ── Subscription summary ──────────────────────────────────────── */}
      {!storesLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Subscribers', value: stores.length },
            ...plans.map((p) => ({ label: p.name, value: planCounts[p.id] ?? 0 })),
          ].map((s) => (
            <div key={s.label} className="border border-[#E5E5E5] bg-white">
              <div className="px-4 py-3 border-b border-[#E5E5E5]">
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{s.label}</p>
              </div>
              <div className="px-4 py-4">
                <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{s.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Plan definitions ──────────────────────────────────────────── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5] flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Plan Definitions</p>
            <p className="text-[11px] text-[#737373] mt-0.5">Edit names, prices, and features. Save to publish changes to the homepage.</p>
          </div>
          <Button size="sm" onClick={handleSavePlans} loading={savingPlans}>Save Plans</Button>
        </div>

        {plansLoading ? (
          <div className="px-6 py-10 text-center text-sm text-[#737373]">Loading...</div>
        ) : (
          <div className="px-6 py-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
            {plans.map((plan) => {
              const dark = plan.highlight;
              const base = dark ? 'text-white' : 'text-[#0A0A0A]';
              const muted = dark ? 'text-white/50' : 'text-[#737373]';
              const border = dark ? 'border-white/20' : 'border-[#E5E5E5]';
              const input = `bg-transparent border-b focus:outline-none pb-1 w-full ${base} ${border}`;

              return (
                <div key={plan.id} className={`border p-5 space-y-4 ${dark ? 'border-black bg-black' : 'border-[#E5E5E5]'}`}>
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
                    className={`text-lg font-bold ${input}`}
                    placeholder="Plan name"
                  />

                  <div className="flex items-baseline gap-2">
                    <input
                      value={plan.price}
                      onChange={(e) => setPlanField(plan.id, 'price', e.target.value)}
                      className={`text-2xl font-bold w-28 ${input}`}
                      placeholder="Price"
                    />
                    <input
                      value={plan.period}
                      onChange={(e) => setPlanField(plan.id, 'period', e.target.value)}
                      className={`text-sm w-24 ${dark ? 'text-white/50' : 'text-[#737373]'} ${border} bg-transparent border-b focus:outline-none pb-1`}
                      placeholder="/ month"
                    />
                  </div>

                  <div>
                    <p className={`text-[9px] font-bold uppercase tracking-widest mb-1.5 ${muted}`}>Features (one per line)</p>
                    <textarea
                      value={plan.features.join('\n')}
                      onChange={(e) => setPlanField(plan.id, 'features', e.target.value.split('\n'))}
                      rows={6}
                      className={`w-full text-sm bg-transparent border p-2 resize-none focus:outline-none ${dark ? 'text-white/80 border-white/20' : 'text-[#737373] border-[#E5E5E5]'}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Vendor subscriptions ──────────────────────────────────────── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Vendor Subscriptions</p>
          <p className="text-[11px] text-[#737373] mt-0.5">Assign plans and track payment status for each approved vendor.</p>
        </div>

        {storesLoading ? (
          <div className="px-6 py-10 text-center text-sm text-[#737373]">Loading...</div>
        ) : stores.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#737373]">No approved vendors yet.</div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {stores.map((store) => {
              const changes = vendorChanges[store.id] ?? {};
              const currentPlan  = (changes.plan       ?? store.plan       ?? 'starter') as string;
              const currentStatus = (changes.planStatus ?? store.planStatus ?? 'active')  as string;
              const hasChanges   = !!vendorChanges[store.id];

              return (
                <div key={store.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#0A0A0A] truncate">{store.name}</p>
                    <p className="text-[11px] text-[#737373]">{store.vendorEmail}</p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                    <Badge variant={storeStatusBadge(store.status)}>{store.status}</Badge>

                    <select
                      value={currentPlan}
                      onChange={(e) => setVendorChange(store.id, 'plan' as keyof Store, e.target.value)}
                      className="border border-[#E5E5E5] px-2 py-1.5 text-[10px] font-bold uppercase tracking-widest bg-white text-[#0A0A0A] focus:outline-none focus:border-black"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>

                    <select
                      value={currentStatus}
                      onChange={(e) => setVendorChange(store.id, 'planStatus' as keyof Store, e.target.value)}
                      className={`border px-2 py-1.5 text-[10px] font-bold uppercase tracking-widest bg-white focus:outline-none focus:border-black ${
                        currentStatus === 'active' ? 'border-black text-black' :
                        currentStatus === 'overdue' ? 'border-amber-400 text-amber-600' :
                        'border-red-300 text-red-600'
                      }`}
                    >
                      {Object.entries(PLAN_STATUS_LABELS).map(([v, l]) => (
                        <option key={v} value={v}>{l}</option>
                      ))}
                    </select>

                    <Button
                      size="sm"
                      onClick={() => saveVendorPlan(store)}
                      loading={savingId === store.id}
                      disabled={!hasChanges}
                    >
                      Save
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
