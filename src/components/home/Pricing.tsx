'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BILLING_PERIODS, type BillingPeriodId, calcPrice, formatNaira, periodDisplayName, totalBilledLabel } from '../../lib/billingPeriods';
import { useSubscriptions } from '../../lib/useSubscriptions';
import Icon from './Icon';
import Slider from './Slider';

const PLANS = [
  { name: 'Starter', base: null, price: 'Free', after: 'forever', badge: null, features: ['1 storefront', 'Up to 20 products', 'Bank transfer payments', 'Order management', 'Customer directory', 'A link like kuxtoma.com/yourshop'], cta: 'Start free', href: '/vendor/register' },
  { name: 'Growth', base: 8999, price: '', after: '', badge: 'Most popular', features: ['Everything in Starter', 'Unlimited products', 'Online payments (Paystack or Stripe)', 'Priority approval', 'Analytics dashboard', 'An address like yourshop.kuxtoma.com'], cta: 'Choose Growth', href: '/vendor/register' },
  { name: 'Premium', base: 15999, price: '', after: '', badge: null, features: ['Everything in Growth', 'Custom domain', 'SEO tools', 'Advanced analytics', 'Priority support', 'White-glove onboarding'], cta: 'Choose Premium', href: '/vendor/register' },
];

export default function Pricing() {
  const [period, setPeriod] = useState<BillingPeriodId>('monthly');
  const subscriptionsOn = useSubscriptions();
  const now = BILLING_PERIODS.find((p) => p.id === period)!;

  // No data-reveal here: this replaces the prices after the page has set up its fade-ins
  if (subscriptionsOn === false) {
    return (
      <section id="pricing" className="k-section">
        <div className="k-wrap">
          <h2 className="k-h2">Everything is free right now.</h2>
          <div className="k-enterprise">
            <div><h3 className="k-h3">Every feature, no monthly fee</h3><p>Unlimited products, online payments, order management, analytics, your own kuxtoma.com address and your own domain.</p></div>
            <Link href="/vendor/register" className="k-btn k-btn-line">Start free</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="pricing" className="k-section">
      <div className="k-wrap">
        <div className="k-split" data-reveal>
          <h2 className="k-h2">Start free. Pay when you grow.</h2>
          <div>
            <div className="k-tabs k-periods" role="group" aria-label="How often you pay">
              {BILLING_PERIODS.map((p) => (
                <button key={p.id} type="button" aria-pressed={p.id === period} onClick={() => setPeriod(p.id)}>{periodDisplayName(p.id)}</button>
              ))}
            </div>
            <p className="k-save" aria-live="polite">{now.savingsBadge ? `${now.savingsBadge} on paid plans` : 'Pay for longer and save up to 50%'}</p>
          </div>
        </div>
        <Slider label="Plans" className="k-plans">
          {PLANS.map((plan, i) => {
            const sum = plan.base ? calcPrice(plan.base, period) : null;
            return (
              <article key={plan.name} className={`k-plan ${plan.badge ? 'is-main' : ''}`} data-reveal style={{ '--i': i } as React.CSSProperties}>
                <h3>{plan.name}{plan.badge && <span>{plan.badge}</span>}</h3>
                <p className="k-price"><b>{sum ? formatNaira(sum.perMonth) : plan.price}</b> {sum ? 'a month' : plan.after}</p>
                <p className="k-billed">{sum ? (period === 'monthly' ? 'billed monthly' : `${formatNaira(sum.total)} ${totalBilledLabel(period)}`) : 'No monthly fee'}</p>
                <ul>{plan.features.map((f) => <li key={f}><Icon name="check" size={18} width={2.2} />{f}</li>)}</ul>
                <Link href={sum && period !== 'monthly' ? `${plan.href}?period=${period}` : plan.href} className={`k-btn ${plan.badge ? 'k-btn-white' : 'k-btn-line'}`}>{plan.cta}</Link>
              </article>
            );
          })}
        </Slider>
        <div className="k-enterprise" data-reveal>
          <div><h3 className="k-h3">Enterprise</h3><p>Multiple storefronts, a dedicated account manager, custom integrations, an uptime guarantee and a white-label option.</p></div>
          <Link href="/contact" className="k-btn k-btn-line">Contact us</Link>
        </div>
      </div>
    </section>
  );
}
