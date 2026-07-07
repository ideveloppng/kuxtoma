'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getVendorSubscriptionRequests } from '../../../lib/firestore';
import type { Store, SubscriptionRequest } from '../../../lib/types';
import { BILLING_PERIODS, type BillingPeriodId, calcPrice, formatNaira, totalBilledLabel } from '../../../lib/billingPeriods';
import Link from 'next/link';

// ─── Plan definitions ─────────────────────────────────────────────────────────

const BASE_PRICES: Record<string, number | null> = {
  starter: null,
  growth: 8999,
  premium: 15999,
  enterprise: null,
};

const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    price: 'Free',
    period: 'forever',
    urlType: 'Slug URL',
    urlExample: 'kuxtoma.com/your-store',
    urlDesc: 'Your store gets its own clean, shareable URL.',
    features: [
      '1 storefront',
      'Up to 20 products',
      'Bank transfer payments',
      'Order management',
      'Customer directory',
    ],
    cta: null,
    highlight: false,
    badge: null,
  },
  {
    id: 'growth',
    name: 'Growth',
    price: '₦8,999',
    period: '/ month',
    urlType: 'Subdomain URL',
    urlExample: 'your-store.kuxtoma.com',
    urlDesc: 'Your store gets its own branded subdomain.',
    features: [
      'Everything in Starter',
      'Unlimited products',
      'Online payments (Paystack / Stripe)',
      'Priority vendor approval',
      'Analytics dashboard',
    ],
    cta: 'Request Upgrade',
    highlight: true,
    badge: 'Most Popular',
  },
  {
    id: 'premium',
    name: 'Premium',
    price: '₦15,999',
    period: '/ month',
    urlType: 'Custom Domain',
    urlExample: 'yourstore.com',
    urlDesc: 'Point your own domain name directly to your store.',
    features: [
      'Everything in Growth',
      'Custom domain (yourstore.com)',
      'SEO tools',
      'Advanced analytics',
      'Priority support',
      'White-glove onboarding',
    ],
    cta: 'Request Upgrade',
    highlight: false,
    badge: 'All Features',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    period: 'contact us',
    urlType: 'Custom Domain',
    urlExample: 'yourstore.com',
    urlDesc: 'Fully custom infrastructure for high-volume operations.',
    features: [
      'Everything in Premium',
      'Multiple storefronts',
      'Dedicated account manager',
      'Custom integrations',
      'SLA & uptime guarantee',
      'White-label option',
    ],
    cta: 'Contact Us',
    highlight: false,
    badge: null,
  },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function VendorPlanPage() {
  const { user } = useAuth();
  const [store, setStore]           = useState<Store | null>(null);
  const [pendingRequest, setPendingRequest] = useState<SubscriptionRequest | null>(null);
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) {
        const reqs = await getVendorSubscriptionRequests(user!.uid);
        const pending = reqs.find((r) => r.status === 'pending') ?? null;
        setPendingRequest(pending);
      }
      setLoading(false);
    });
  }, [user]);

  const [cardPeriods, setCardPeriods] = useState<Record<string, BillingPeriodId>>({});

  const currentPlanId = store?.plan ?? 'starter';
  const currentPlan = PLANS.find((p) => p.id === currentPlanId) ?? PLANS[0];

  function planRank(id: string) { return PLANS.findIndex((p) => p.id === id); }

  if (loading) {
    return <div className="text-sm text-[#737373]">Loading...</div>;
  }

  return (
    <div className="space-y-8 w-full">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Plan & Billing</h2>
      </div>

      {/* Pending upgrade notice */}
      {pendingRequest && (
        <div className="border border-amber-400 bg-amber-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-start gap-3">
            <span className="flex-shrink-0 mt-0.5">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700 mb-0.5">
                Upgrade Pending Approval
              </p>
              <p className="text-sm text-amber-700">
                Your upgrade request to the <strong className="capitalize">{pendingRequest.requestedPlan}</strong> plan is awaiting payment confirmation.
                We will activate it within 24 hours of verifying your payment.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Current plan summary */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Your Current Plan</p>
        </div>
        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-3">
              <p className="text-xl font-bold tracking-tight text-[#0A0A0A] capitalize">{currentPlan.name}</p>
              <span className={`px-2 py-1 text-[8px] font-bold uppercase tracking-widest ${
                store?.planStatus === 'overdue'   ? 'bg-amber-100 text-amber-700' :
                store?.planStatus === 'cancelled' ? 'bg-red-100 text-red-600' :
                'bg-accent text-white'
              }`}>
                {store?.planStatus ?? 'Active'}
              </span>
            </div>
            <p className="text-sm text-[#737373]">
              {currentPlan.price === 'Free' ? 'Free forever' : `${currentPlan.price} ${currentPlan.period}`}
            </p>
          </div>
          <div className="border border-[#E5E5E5] px-5 py-4 bg-[#F9F9F9] min-w-[220px]">
            <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-1">{currentPlan.urlType}</p>
            {currentPlan.urlType === 'Subdomain URL' && !store?.subdomain ? (
              <>
                <p className="text-[11px] text-[#737373]">Not set up yet</p>
                <Link
                  href="/vendor/settings#subdomain"
                  className="inline-block text-[10px] font-bold uppercase tracking-widest text-accent hover:text-accent/80 mt-1.5"
                >
                  Set up your subdomain →
                </Link>
              </>
            ) : (
              <>
                <p className="text-[11px] font-mono text-[#0A0A0A]">
                  {currentPlan.urlType === 'Subdomain URL' && store?.subdomain
                    ? `${store.subdomain}.kuxtoma.com`
                    : currentPlan.urlExample.replace('your-store', store?.slug ?? 'your-store')}
                </p>
                <p className="text-[10px] text-[#AAAAAA] mt-1">{currentPlan.urlDesc}</p>
                {currentPlan.urlType === 'Subdomain URL' && store?.subdomain && (
                  <Link
                    href="/vendor/settings#subdomain"
                    className="inline-block text-[10px] font-bold uppercase tracking-widest text-accent hover:text-accent/80 mt-1.5"
                  >
                    Manage subdomain →
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Plan comparison */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-4">Compare Plans</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PLANS.map((plan) => {
            const isCurrent = plan.id === currentPlanId;
            const isUpgrade = planRank(plan.id) > planRank(currentPlanId);
            // The "Most Popular" dark treatment is for upsell appeal only — when this
            // plan is also the vendor's current plan, render it as a normal light card
            // (white-on-white text would otherwise be unreadable, see isCurrent ring below)
            const dark = plan.highlight && !isCurrent;
            const baseMonthly = BASE_PRICES[plan.id] ?? null;
            const selectedPeriodId = (cardPeriods[plan.id] ?? 'monthly') as BillingPeriodId;
            const pricing = baseMonthly ? calcPrice(baseMonthly, selectedPeriodId) : null;
            const isMonthly = selectedPeriodId === 'monthly';
            const upgradeHref = plan.id !== 'enterprise'
              ? `/vendor/plan/upgrade/${plan.id}${selectedPeriodId !== 'monthly' ? `?period=${selectedPeriodId}` : ''}`
              : '/contact';

            return (
              <div
                key={plan.id}
                className={`border flex flex-col ${
                  isCurrent ? 'border-accent ring-2 ring-accent ring-offset-2 bg-white' :
                  dark       ? 'border-accent bg-accent text-white' :
                               'border-[#E5E5E5] bg-white'
                }`}
              >
                <div className={`px-6 py-5 border-b ${dark ? 'border-white/10' : 'border-[#E5E5E5]'}`}>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      {isCurrent && (
                        <span className="inline-block text-[8px] font-bold uppercase tracking-widest bg-accent text-white px-2 py-0.5">
                          Current Plan
                        </span>
                      )}
                      {!isCurrent && plan.badge && (
                        <span className={`inline-block text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 ${dark ? 'bg-white text-accent' : 'bg-accent text-white'}`}>
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    {pricing && !isMonthly && pricing.period.savingsBadge && (
                      <span className="text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 bg-[#7C3AED] text-white whitespace-nowrap">{pricing.period.savingsBadge}</span>
                    )}
                  </div>
                  <p className={`text-[9px] font-bold uppercase tracking-widest mb-2 ${dark ? 'text-white/50' : 'text-[#737373]'}`}>
                    {plan.name}
                  </p>
                  {/* Period tabs for paid plans */}
                  {baseMonthly && (
                    <div className={`flex gap-px mb-3 border ${dark ? 'border-white/20' : 'border-[#E5E5E5]'}`}>
                      {BILLING_PERIODS.map((p) => {
                        const active = selectedPeriodId === p.id;
                        return (
                          <button
                            key={p.id}
                            onClick={() => setCardPeriods((prev) => ({ ...prev, [plan.id]: p.id }))}
                            className={`flex-1 py-1 text-[7px] font-bold uppercase tracking-wider transition-colors ${
                              dark
                                ? active ? 'bg-white text-accent' : 'text-white/50 hover:text-white'
                                : active ? 'bg-[#0A0A0A] text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex items-baseline gap-1.5">
                    <span className={`text-2xl font-bold tracking-tight ${dark ? 'text-white' : 'text-[#0A0A0A]'}`}>
                      {pricing ? formatNaira(pricing.perMonth) : plan.price}
                    </span>
                    <span className={`text-sm ${dark ? 'text-white/50' : 'text-[#737373]'}`}>
                      {pricing ? pricing.period.billedSuffix : plan.period}
                    </span>
                  </div>
                  {pricing && !isMonthly && (
                    <p className={`text-[10px] mt-1 ${dark ? 'text-white/40' : 'text-[#AAAAAA]'}`}>
                      {formatNaira(pricing.total)} {totalBilledLabel(selectedPeriodId)}
                    </p>
                  )}
                </div>

                {/* URL type callout */}
                <div className={`px-6 py-3 border-b ${dark ? 'border-white/10 bg-white/5' : 'border-[#E5E5E5] bg-[#F9F9F9]'}`}>
                  <p className={`text-[8px] font-bold uppercase tracking-widest mb-0.5 ${dark ? 'text-white/40' : 'text-[#AAAAAA]'}`}>
                    Store URL
                  </p>
                  <p className={`text-[10px] font-bold ${dark ? 'text-white/80' : 'text-[#0A0A0A]'}`}>
                    {plan.urlType}
                  </p>
                  <p className={`text-[9px] font-mono mt-0.5 ${dark ? 'text-white/40' : 'text-[#AAAAAA]'}`}>
                    {plan.urlExample}
                  </p>
                </div>

                <div className="px-6 py-5 flex-1 space-y-2.5">
                  {plan.features.map((f) => (
                    <div key={f} className="flex items-start gap-2">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                        stroke={dark ? 'rgba(255,255,255,0.5)' : '#737373'} strokeWidth="2" className="mt-0.5 flex-shrink-0">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <span className={`text-sm ${dark ? 'text-white/80' : 'text-[#737373]'}`}>{f}</span>
                    </div>
                  ))}
                </div>

                <div className="px-6 pb-6">
                  {isCurrent ? (
                    <div className={`w-full text-center py-3 text-[10px] font-bold uppercase tracking-[0.2em] border ${
                      dark ? 'border-white/20 text-white/40' : 'border-[#E5E5E5] text-[#AAAAAA]'
                    }`}>
                      Current Plan
                    </div>
                  ) : pendingRequest?.requestedPlan === plan.id ? (
                    <div className="w-full text-center py-3 text-[10px] font-bold uppercase tracking-[0.2em] border border-amber-400 bg-amber-50 text-amber-700">
                      Pending Approval
                    </div>
                  ) : isUpgrade ? (
                      <Link
                        href={upgradeHref}
                        className={`block w-full text-center py-3 text-[10px] font-bold uppercase tracking-[0.2em] border transition-colors ${
                          dark ? 'border-white text-white hover:bg-white hover:text-black'
                               : 'border-[#0A0A0A] text-[#0A0A0A] hover:bg-accent hover:border-accent hover:text-white'
                        }`}
                      >
                        {plan.id === 'enterprise' ? 'Contact Us →' : 'Request Upgrade →'}
                      </Link>
                  ) : (
                    <div className={`w-full text-center py-3 text-[10px] font-bold uppercase tracking-[0.2em] border ${
                      dark ? 'border-white/10 text-white/25' : 'border-[#E5E5E5] text-[#CCCCCC]'
                    }`}>
                      Downgrade
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Info note */}
      <div className="border border-[#E5E5E5] bg-[#F9F9F9] px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">How upgrades work</p>
        <p className="text-[11px] text-[#737373] leading-relaxed">
          Click <strong>Upgrade</strong> to choose a payment method. Pay online with your card via Paystack and your
          plan activates instantly. If you prefer a bank transfer, upload your payment proof and we&apos;ll activate
          your plan within 24 hours of confirming the transfer. You can also use your referral commission balance
          to upgrade at no extra cost.
        </p>
      </div>
    </div>
  );
}
