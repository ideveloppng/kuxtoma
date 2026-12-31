'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getVendorSubscriptionRequests } from '../../../lib/firestore';
import type { Store, SubscriptionRequest } from '../../../lib/types';
import { BILLING_PERIODS, type BillingPeriodId, calcPrice, formatNaira, totalBilledLabel } from '../../../lib/billingPeriods';
import { useSubscriptions } from '../../../lib/useSubscriptions';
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
  const subscriptionsOn = useSubscriptions();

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

  if (loading || subscriptionsOn === null) {
    return <div className="text-sm text-muted">Loading...</div>;
  }

  if (!subscriptionsOn) {
    return (
      <div className="w-full space-y-4">
        <h1 className="kd-title">Plan & Billing</h1>
        <div className="rounded-ui border border-hairline bg-page px-6 py-6">
          <h2 className="text-xl font-medium tracking-tight text-ink">Everything is free right now</h2>
          <p className="mt-1 text-sm text-muted">Your shop has every feature. There is nothing to pay.</p>
          <ul className="mt-5 grid gap-3 text-sm text-ink sm:grid-cols-2">
            {[
              ['Unlimited products', null],
              ['Online payments', '/vendor/settings/payment'],
              ['Your own kuxtoma.com address', '/vendor/settings/url#subdomain'],
              ['Your own domain', '/vendor/settings/url#custom-domain'],
            ].map(([name, href]) => (
              <li key={name} className="flex items-center justify-between gap-3 rounded-ui bg-soft px-4 py-3">
                {name}
                {href && <Link href={href} className="link-draw text-[0.8125rem] text-accent-strong">Set up</Link>}
              </li>
            ))}
          </ul>
          {pendingRequest && (
            <p className="mt-5 text-sm text-warning-strong">
              Your earlier request for the <span className="capitalize">{pendingRequest.requestedPlan}</span> plan is still being reviewed.
            </p>
          )}
          {currentPlanId !== 'starter' && (
            <p className="mt-5 text-sm text-muted">Your {currentPlan.name} plan is kept for when plans return.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full">
      <div>
        <h1 className="kd-title">Plan & Billing</h1>
      </div>

      {/* Pending upgrade notice */}
      {pendingRequest && (
        <div className="flex flex-col gap-3 rounded-ui border border-warning/60 bg-warning/10 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex-shrink-0 mt-0.5">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </span>
            <div>
              <p className="field-label text-warning-strong mb-0.5">
                Upgrade Pending Approval
              </p>
              <p className="text-sm text-warning-strong">
                Your upgrade request to the <strong className="capitalize">{pendingRequest.requestedPlan}</strong> plan is awaiting payment confirmation.
                We will activate it within 24 hours of verifying your payment.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Current plan summary */}
      <div className="kd-violet kd-nowplan">
        <div>
          <p className="field-label text-ink">Your Current Plan</p>
        </div>
        <div className="flex flex-col gap-5 px-6 py-5 sm:flex-row sm:items-center">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-3">
              <p className="text-xl font-medium tracking-tight capitalize text-ink">{currentPlan.name}</p>
              <span className={`rounded-full px-2.5 py-1 text-[0.6875rem] font-medium ${
                store?.planStatus === 'overdue'   ? 'bg-warning/15 text-warning-strong' :
                store?.planStatus === 'cancelled' ? 'bg-danger/15 text-danger-strong' :
                'bg-accent text-white'
              }`}>
                {store?.planStatus ?? 'Active'}
              </span>
            </div>
            <p className="text-sm text-muted">
              {currentPlan.price === 'Free' ? 'Free forever' : `${currentPlan.price} ${currentPlan.period}`}
            </p>
          </div>
          <div className="min-w-[220px] rounded-ui border border-hairline bg-soft px-5 py-4">
            <p className="field-label mb-1">{currentPlan.urlType}</p>
            {currentPlan.urlType === 'Subdomain URL' && !store?.subdomain ? (
              <>
                <p className="text-[0.8125rem] text-muted">Not set up yet</p>
                <Link
                  href="/vendor/settings#subdomain"
                  className="link-draw mt-1.5 inline-block text-[0.75rem] text-accent"
                >
                  Set up your subdomain
                </Link>
              </>
            ) : (
              <>
                <p className="font-mono text-[0.8125rem] text-ink">
                  {currentPlan.urlType === 'Subdomain URL' && store?.subdomain
                    ? `${store.subdomain}.kuxtoma.com`
                    : currentPlan.urlExample.replace('your-store', store?.slug ?? 'your-store')}
                </p>
                <p className="mt-1 text-[0.75rem] text-muted">{currentPlan.urlDesc}</p>
                {currentPlan.urlType === 'Subdomain URL' && store?.subdomain && (
                  <Link
                    href="/vendor/settings#subdomain"
                    className="link-draw mt-1.5 inline-block text-[0.75rem] text-accent"
                  >
                    Manage subdomain
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Plan comparison */}
      <div>
        <h2 className="kd-over mt-4">Compare plans</h2>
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
                className={`flex flex-col rounded-ui border ${
                  isCurrent ? 'border-accent ring-2 ring-accent ring-offset-2 bg-page' :
                  dark       ? 'border-transparent bg-[#37319a] text-white' :
                               'border-hairline bg-page'
                }`}
              >
                <div className={`border-b px-6 py-5 ${dark ? 'border-white/20' : 'border-hairline'}`}>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div>
                      {isCurrent && (
                        <span className="inline-block rounded-full bg-accent px-2.5 py-0.5 text-[0.6875rem] font-medium text-white">
                          Current Plan
                        </span>
                      )}
                      {!isCurrent && plan.badge && (
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium ${dark ? 'bg-white text-accent' : 'bg-accent text-white'}`}>
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    {pricing && !isMonthly && pricing.period.savingsBadge && (
                      <span className="whitespace-nowrap rounded-full bg-[#5A5BE0] px-2.5 py-0.5 text-[0.6875rem] font-medium text-white">{pricing.period.savingsBadge}</span>
                    )}
                  </div>
                  <p className={`field-label mb-2 ${dark ? 'text-white' : ''}`}>
                    {plan.name}
                  </p>
                  {/* Period tabs for paid plans */}
                  {baseMonthly && (
                    <div role="tablist" aria-label="Billing period" className={`ui-round mb-3 inline-flex gap-0.5 rounded-full p-0.5 ${dark ? 'bg-white/10' : 'bg-soft'}`}>
                      {BILLING_PERIODS.map((p) => {
                        const active = selectedPeriodId === p.id;
                        return (
                          <button
                            key={p.id}
                            role="tab"
                            aria-selected={active}
                            onClick={() => setCardPeriods((prev) => ({ ...prev, [plan.id]: p.id }))}
                            className={`flex-1 whitespace-nowrap rounded-full px-2 py-1 text-[0.6875rem] font-medium transition-colors ${
                              dark
                                ? active ? 'bg-page text-accent' : 'text-white'
                                : active ? 'bg-ink text-page' : 'text-muted hover:text-ink'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex items-baseline gap-1.5">
                    <span className={`text-2xl font-medium tracking-tight tnum ${dark ? 'text-white' : 'text-ink'}`}>
                      {pricing ? formatNaira(pricing.perMonth) : plan.price}
                    </span>
                    <span className={`text-sm ${dark ? 'text-white' : 'text-muted'}`}>
                      {pricing ? pricing.period.billedSuffix : plan.period}
                    </span>
                  </div>
                  {pricing && !isMonthly && (
                    <p className={`mt-1 text-[0.75rem] tnum ${dark ? 'text-white' : 'text-muted'}`}>
                      {formatNaira(pricing.total)} {totalBilledLabel(selectedPeriodId)}
                    </p>
                  )}
                </div>

                {/* URL type callout */}
                <div className={`border-b px-6 py-3 ${dark ? 'border-white/20 bg-white/5' : 'border-hairline bg-soft'}`}>
                  <p className={`field-label mb-0.5 ${dark ? 'text-white' : ''}`}>
                    Store URL
                  </p>
                  <p className={`text-[0.8125rem] font-medium ${dark ? 'text-white' : 'text-ink'}`}>
                    {plan.urlType}
                  </p>
                  <p className={`mt-0.5 font-mono text-[0.75rem] ${dark ? 'text-white' : 'text-muted'}`}>
                    {plan.urlExample}
                  </p>
                </div>

                <div className="px-6 py-5 flex-1 space-y-2.5">
                  {plan.features.map((f) => (
                    <div key={f} className="flex items-start gap-2">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                        stroke={dark ? '#fff' : '#737373'} strokeWidth="2" className="mt-0.5 flex-shrink-0">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <span className={`text-sm ${dark ? 'text-white' : 'text-muted'}`}>{f}</span>
                    </div>
                  ))}
                </div>

                <div className="px-6 pb-6">
                  {isCurrent ? (
                    <div className={`w-full rounded-full border py-3 text-center text-[0.8125rem] font-medium ${
                      dark ? 'border-white/40 text-white' : 'border-hairline text-muted'
                    }`}>
                      Current Plan
                    </div>
                  ) : pendingRequest?.requestedPlan === plan.id ? (
                    <div className="w-full rounded-full border border-warning/60 bg-warning/10 py-3 text-center text-[0.8125rem] font-medium text-warning-strong">
                      Pending Approval
                    </div>
                  ) : isUpgrade ? (
                      <Link
                        href={upgradeHref}
                        className={`block w-full rounded-full border py-3 text-center text-[0.8125rem] font-medium transition-colors ${
                          dark ? 'border-white text-white hover:bg-white hover:text-deep'
                               : 'border-ink text-ink hover:border-accent hover:bg-accent hover:text-white'
                        }`}
                      >
                        {plan.id === 'enterprise' ? 'Contact Us' : 'Request Upgrade'}
                      </Link>
                  ) : (
                    <div className={`w-full rounded-full border py-3 text-center text-[0.8125rem] font-medium ${
                      dark ? 'border-white/40 text-white' : 'border-hairline text-muted'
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
      <div className="kd-card p-6">
        <p className="kd-over !p-0">How upgrades work</p>
        <p className="text-[0.8125rem] leading-relaxed text-muted">
          Click <strong>Upgrade</strong> to choose a payment method. Pay online with your card via Paystack and your
          plan activates instantly. If you prefer a bank transfer, upload your payment proof and we&apos;ll activate
          your plan within 24 hours of confirming the transfer. You can also use your referral commission balance
          to upgrade at no extra cost.
        </p>
      </div>
    </div>
  );
}
