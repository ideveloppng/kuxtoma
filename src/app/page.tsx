'use client';

import { useState, useEffect } from 'react';
import { getPlatformPaymentConfig } from '../lib/firestore';
import type { PlatformPaymentConfig } from '../lib/types';
import { BILLING_PERIODS, type BillingPeriodId, calcPrice, formatNaira, totalBilledLabel } from '../lib/billingPeriods';
import Link from 'next/link';
import SiteHeader from '../components/SiteHeader';
import FeatureScene from '../components/FeatureScene';
import ThemedLogo from '../components/ThemedLogo';
import { FadeUp, StaggerGrid, StaggerItem } from '../components/landing/ScrollReveal';
import Marquee from '../components/landing/Marquee';
import Testimonials from '../components/landing/Testimonials';
import WhatsAppWidget from '../components/WhatsAppWidget';
import ScrollToTop from '../components/ScrollToTop';

// ─── Static data ──────────────────────────────────────────────────────────────

const TRUSTED = [
  'Adaeze Boutique', 'TechMart NG', 'FarmFresh Kano', 'StyleHouse Abuja',
  'EduBooks Ltd', 'GlowSkin Co.', 'CraftedNG', 'SpiceRouteNG', 'UrbanWear PH', 'AgriMart Jos',
];

const FEATURES = [
  { label: 'Custom Storefronts', desc: 'Every vendor gets a dedicated URL, logo, banner, and product catalogue.', icon: 'store' },
  { label: 'Product Management', desc: 'Create, edit, and organise unlimited products with images and stock tracking.', icon: 'package' },
  { label: 'Order Processing',   desc: 'Real-time order feeds with status updates, from Pending to Delivered.', icon: 'clipboard' },
  { label: 'Bank Transfer',      desc: 'Customers upload receipts; vendors verify and confirm. Zero gateway fees.', icon: 'bank' },
  { label: 'Online Payments',    desc: 'Plug in Paystack or Stripe keys and accept card payments instantly.', icon: 'card' },
  { label: 'Customer Directory', desc: 'Every customer who shops with you is logged and searchable.', icon: 'users' },
  { label: 'Admin Oversight',    desc: 'Platform-wide vendor approval, suspension, and transaction monitoring.', icon: 'shield' },
  { label: 'Multi-Tenancy',      desc: 'Hundreds of independent stores, each isolated and independently configured.', icon: 'grid' },
];

const STEPS = [
  { n: '01', title: 'Apply as a Vendor', desc: 'Fill in your business name, category, and upload registration documents. Takes under two minutes.' },
  { n: '02', title: 'Get Approved',       desc: 'Admin reviews your application. Once approved, your storefront goes live instantly.' },
  { n: '03', title: 'Add Products',       desc: 'Upload product images, set prices, and manage stock from your vendor dashboard.' },
  { n: '04', title: 'Start Selling',      desc: 'Share your store link. Customers browse, add to cart, and pay, online or via bank transfer.' },
];

const FAQS = [
  { q: 'How long does vendor approval take?',                          a: 'Most applications are reviewed within 24 hours. You will receive a notification once your store is approved or if additional information is required.' },
  { q: 'Do I need a payment gateway to start selling?',                a: 'No. Bank transfer is available out of the box with zero setup. Simply enter your bank details in your store settings and customers can pay immediately.' },
  { q: 'Can I use both Paystack and bank transfer at the same time?',  a: 'Yes. Enable any combination of payment methods from your settings. Customers will see whichever methods you have activated at checkout.' },
  { q: 'Is customer data shared between vendors?',                     a: 'Never. Each vendor can only see customers who have registered or purchased through their own storefront. Data is strictly isolated.' },
  { q: 'What currencies are supported?',                               a: 'The platform currently displays pricing in Nigerian Naira (₦). Multi-currency support is on the roadmap.' },
  { q: 'Can I customise my storefront logo and banner?',               a: 'Yes. Upload your logo and a banner image from Store Settings. They appear immediately on your public storefront.' },
];

// ─── SVG feature icons ────────────────────────────────────────────────────────

const ICONS: Record<string, React.ReactNode> = {
  store:     <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
  package:   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>,
  clipboard: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>,
  bank:      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>,
  card:      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
  users:     <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>,
  shield:    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  grid:      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
};

// ─── Page ─────────────────────────────────────────────────────────────────────

const WRAP = 'mx-auto w-full max-w-[1280px] px-[var(--gutter)]';
const H2 = 'text-[clamp(1.9rem,4vw,3.25rem)] font-medium leading-[1.05] tracking-[-0.03em] text-ink';
const EYEBROW = 'field-label mb-4';

const PLANS = [
  { name: 'Starter',    baseMonthly: null,  planId: 'starter',    highlight: false, badge: null,           features: ['1 storefront', 'Up to 20 products', 'Bank transfer payments', 'Order management', 'Customer directory', 'Slug URL (kuxtoma.com/slug)'], cta: 'Get Started', href: '/vendor/register' },
  { name: 'Growth',     baseMonthly: 8999,  planId: 'growth',     highlight: true,  badge: 'Most Popular', features: ['Everything in Starter', 'Unlimited products', 'Online payments (Paystack / Stripe)', 'Priority approval', 'Analytics dashboard', 'Subdomain URL (store.kuxtoma.com)'], cta: 'Get Started', href: '/vendor/register' },
  { name: 'Premium',    baseMonthly: 15999, planId: 'premium',    highlight: false, badge: 'All Features', features: ['Everything in Growth', 'Custom domain', 'SEO tools', 'Advanced analytics', 'Priority support', 'White-glove onboarding'], cta: 'Get Started', href: '/vendor/register' },
  { name: 'Enterprise', baseMonthly: null,  planId: 'enterprise', highlight: false, badge: null,           features: ['Multiple storefronts', 'Dedicated account manager', 'Custom integrations', 'SLA & uptime guarantee', 'White-label option'], cta: 'Contact Us', href: '/contact' },
];

const PARTNER_STATS = [
  { stat: '30%', label: 'Commission rate on plan revenue' },
  { stat: '₦0',  label: 'Cost to join the programme' },
  { stat: '14d', label: 'Hold period before payout' },
];

const PARTNER_STEPS = [
  { n: '01', title: 'Sign up free',       desc: 'Create a partner account in under a minute. No approval required. You get a unique referral code immediately.' },
  { n: '02', title: 'Share your link',    desc: 'Send your referral link to potential vendors. When they sign up and pay for a plan, you get credit automatically.' },
  { n: '03', title: 'Track commissions',  desc: 'Your partner dashboard shows every referred vendor, each commission amount, and its current status in real time.' },
  { n: '04', title: 'Get paid',           desc: 'Once your hold period clears, commissions are confirmed. Admin sends payouts directly to your bank account.' },
];

const FOOTER_PLATFORM = [
  ['Open a Store', '/vendor/register'],
  ['Vendor Login', '/vendor'],
  ['Partner Programme', '/partners'],
  ['Become a Partner', '/influencer/register'],
  ['Partner Login', '/influencer'],
];
const FOOTER_PRODUCT = [['Features', '/#features'], ['How It Works', '/#how-it-works'], ['Pricing', '/#pricing'], ['FAQ', '/#faq'], ['Contact', '/contact']];
const FOOTER_LEGAL = [['Privacy Policy', '/legal/privacy'], ['Terms of Service', '/legal/terms'], ['Cookie Policy', '/legal/cookies']];

const SOCIALS: Array<{ key: keyof PlatformPaymentConfig; label: string; fill: boolean; path: React.ReactNode }> = [
  { key: 'socialInstagram', label: 'Instagram', fill: false, path: <><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.5" fill="currentColor"/></> },
  { key: 'socialTiktok', label: 'TikTok', fill: true, path: <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.77 1.52V6.76a4.85 4.85 0 01-1-.07z"/> },
  { key: 'socialTwitter', label: 'X / Twitter', fill: true, path: <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/> },
  { key: 'socialFacebook', label: 'Facebook', fill: true, path: <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/> },
  { key: 'socialYoutube', label: 'YouTube', fill: true, path: <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/> },
  { key: 'socialLinkedin', label: 'LinkedIn', fill: true, path: <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/> },
];

function SectionHead({ eyebrow, children }: { eyebrow: string; children: React.ReactNode }) {
  return (
    <FadeUp className="mb-12 sm:mb-16">
      <p className={EYEBROW}>{eyebrow}</p>
      <h2 className={H2}>{children}</h2>
    </FadeUp>
  );
}

function Check() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-1 flex-shrink-0 text-success-strong">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformPaymentConfig | null>(null);
  const [cardPeriods, setCardPeriods] = useState<Record<string, BillingPeriodId>>({});

  useEffect(() => {
    getPlatformPaymentConfig().then(setPlatformConfig).catch(() => {});
  }, []);

  const socials = platformConfig ? SOCIALS.filter((x) => platformConfig[x.key]) : [];

  return (
    <>
      {/* JSON-LD structured data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([
          {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Kuxtoma',
            url: 'https://kuxtoma.com',
            logo: 'https://kuxtoma.com/logo.png',
            description: 'Multi-vendor e-commerce platform built for Nigerian businesses. Create a free online store and start selling in minutes.',
            foundingLocation: { '@type': 'Country', name: 'Nigeria' },
            contactPoint: {
              '@type': 'ContactPoint',
              contactType: 'customer support',
              url: 'https://kuxtoma.com/contact',
            },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'Kuxtoma',
            url: 'https://kuxtoma.com',
            description: 'Free online store platform for Nigerian vendors. Sell anything online with bank transfer and card payment support.',
          },
        ]) }}
      />
      <SiteHeader dark />
      <div className="flex flex-col bg-page" style={{ overflowX: 'clip' }}>

        {/* ── Hero ─────────────────────────────────────────────────── */}
        <section className="bg-deep text-[#F3F3EF]">
          {/* No forced viewport-height min-height: the section is only as tall as its content
              (previously it matched the full viewport, which made the animation loom too large). */}
          <div className="grid lg:grid-cols-[1.05fr_1fr] lg:items-center">
            {/* No `order` utility here: DOM order alone puts this first on the mobile stack (text
                before the animation) and, from `lg` up, first in the grid's row (the left column). */}
            <div className="flex flex-col justify-center px-[var(--gutter)] py-14 sm:py-20 lg:py-24 lg:pl-[max(var(--gutter),calc((100vw-1280px)/2+var(--gutter)))]">
              <p className="mb-6 text-[0.78rem] font-medium uppercase tracking-[0.14em] text-[#A0A0A8]">
                Free for Nigerian business owners
              </p>
              <h1 className="text-[clamp(2.6rem,7.2vw,4rem)] font-medium leading-none tracking-[-0.045em] lg:text-[clamp(3rem,4.8vw,4.75rem)]">
                <span className="block text-balance">Your business is bigger</span>
                <span className="block text-[#A0A0A8]">than your DMs.</span>
              </h1>
              <p className="mt-8 max-w-xl text-[1.0625rem] leading-[1.65] text-[#A0A0A8]">
                Build a free online store in 2 minutes: products, payments, orders, and WhatsApp support, all in one place. No developer. No wahala.
              </p>
              <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/vendor/register" className="btn ui-round btn-light btn-lg">
                  <span className="btn-label">Open a Store for Free
                    <svg className="btn-arrow" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                  </span>
                </Link>
                <a href="#how-it-works" className="btn ui-round btn-outline-light btn-lg">See How It Works</a>
              </div>
              <dl className="mt-14 grid max-w-xl grid-cols-3 gap-6 border-t border-[#25272C] pt-8">
                {[['0%', 'Commission'], ['< 24h', 'Approval time'], ['2 min', 'To set up']].map(([val, label]) => (
                  <div key={label}>
                    <dd className="tnum text-[clamp(1.75rem,3.4vw,2.75rem)] font-medium leading-none tracking-[-0.03em]">{val}</dd>
                    <dt className="mt-2 text-[0.78rem] uppercase tracking-[0.12em] text-[#A0A0A8]">{label}</dt>
                  </div>
                ))}
              </dl>
            </div>
            {/* Three small, independent animations instead of one tall panel — each one idea:
                your storefront, an order coming in, a payment confirming. */}
            <div className="grid grid-cols-1 gap-3 px-[var(--gutter)] py-10 lg:pr-[max(var(--gutter),calc((100vw-1280px)/2+var(--gutter)))]">
              {([
                ['store', 'Custom Storefronts'],
                ['order', 'Order Processing'],
                ['pay', 'Instant Payments'],
              ] as const).map(([kind, label]) => (
                <div key={kind} className="rounded-ui border border-[#25272C] bg-[#101216] p-2">
                  <FeatureScene kind={kind} className="h-36 sm:h-40" />
                  <p className="px-2 pb-1 pt-2 text-[0.78rem] font-medium uppercase tracking-[0.12em] text-[#A0A0A8]">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Trusted By ───────────────────────────────────────────── */}
        <section className="overflow-hidden border-b border-hairline py-8" aria-label="Trusted by">
          <div className={`${WRAP} mb-5`}><p className="field-label">Trusted By</p></div>
          <Marquee items={TRUSTED} />
        </section>

        {/* ── Features ─────────────────────────────────────────────── */}
        <section id="features" className="border-b border-hairline py-20 sm:py-28">
          <div className={WRAP}>
            <SectionHead eyebrow="Features">Everything a vendor needs.<br />Nothing they don&apos;t.</SectionHead>
            <StaggerGrid className="grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f, i) => (
                <StaggerItem key={f.label} index={i}>
                  <div className="h-full border-t border-hairline py-8">
                    <div className="mb-5 text-ink">{ICONS[f.icon]}</div>
                    <h3 className="mb-2 text-[1.0625rem] font-medium tracking-[-0.01em] text-ink">{f.label}</h3>
                    <p className="text-[0.9375rem] leading-relaxed text-muted">{f.desc}</p>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </section>

        {/* ── How It Works ─────────────────────────────────────────── */}
        <section id="how-it-works" className="border-b border-hairline bg-soft py-20 sm:py-28">
          <div className={WRAP}>
            <SectionHead eyebrow="How It Works">Live in four steps.</SectionHead>
            <StaggerGrid className="grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <StaggerItem key={step.n} index={i}>
                  <div className="h-full border-t border-ink py-8">
                    <p className="tnum mb-6 text-[3rem] font-light leading-none tracking-[-0.04em] text-muted">{step.n}</p>
                    <h3 className="mb-3 text-[1.0625rem] font-medium tracking-[-0.01em] text-ink">{step.title}</h3>
                    <p className="text-[0.9375rem] leading-relaxed text-muted">{step.desc}</p>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </section>

        {/* ── Pricing ──────────────────────────────────────────────── */}
        <section id="pricing" className="border-b border-hairline py-20 sm:py-28">
          <div className={WRAP}>
            <SectionHead eyebrow="Pricing">Simple, transparent plans.</SectionHead>
            <StaggerGrid className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {PLANS.map((plan, i) => {
                const selectedPeriodId = (cardPeriods[plan.name] ?? 'monthly') as BillingPeriodId;
                const pricing = plan.baseMonthly ? calcPrice(plan.baseMonthly, selectedPeriodId) : null;
                const isMonthly = selectedPeriodId === 'monthly';
                const upgradeHref = plan.baseMonthly
                  ? `${plan.href}${selectedPeriodId !== 'monthly' ? `?period=${selectedPeriodId}` : ''}`
                  : plan.href;
                return (
                  <StaggerItem key={plan.name} index={i}>
                    <div className={`ui-round flex h-full flex-col rounded-ui border bg-page p-7 ${plan.highlight ? 'border-ink' : 'border-hairline'}`}>
                      <div className="mb-5 flex min-h-[1.75rem] items-center justify-between gap-2">
                        {plan.badge
                          ? <span className={`ui-round rounded-full px-3 py-1 text-[0.7rem] font-medium uppercase tracking-[0.1em] ${plan.highlight ? 'bg-accent/10 text-accent-strong' : 'bg-soft text-muted'}`}>{plan.badge}</span>
                          : <span />}
                        {pricing && !isMonthly && pricing.period.savingsBadge && (
                          <span className="ui-round whitespace-nowrap rounded-full bg-success/15 px-2.5 py-1 text-[0.7rem] font-medium uppercase tracking-[0.1em] text-success-strong">{pricing.period.savingsBadge}</span>
                        )}
                      </div>

                      <h3 className="field-label mb-4">{plan.name}</h3>

                      {plan.baseMonthly && (
                        <div role="group" aria-label={`${plan.name} billing period`} className="ui-round mb-5 flex gap-1 rounded-full bg-soft p-1">
                          {BILLING_PERIODS.map((p) => {
                            const active = selectedPeriodId === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setCardPeriods((prev) => ({ ...prev, [plan.name]: p.id }))}
                                className={`min-h-[2rem] flex-1 rounded-full px-1 text-[0.72rem] font-medium transition-colors duration-200 ${active ? 'bg-ink text-page' : 'text-muted hover:text-ink'}`}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="mb-1 flex flex-wrap items-baseline gap-x-2">
                        <span className="tnum text-[2.5rem] font-medium leading-none tracking-[-0.03em] text-ink">
                          {pricing ? formatNaira(pricing.perMonth) : plan.name === 'Starter' ? 'Free' : 'Custom'}
                        </span>
                        <span className="text-[0.9375rem] text-muted">
                          {pricing ? pricing.period.billedSuffix : plan.name === 'Starter' ? 'forever' : 'contact us'}
                        </span>
                      </div>
                      {pricing && !isMonthly && (
                        <p className="tnum text-[0.8125rem] text-muted">{formatNaira(pricing.total)} {totalBilledLabel(selectedPeriodId)}</p>
                      )}

                      <div className="my-6 h-px w-full bg-hairline" />
                      <ul className="mb-8 flex-1 space-y-3">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-start gap-2.5">
                            <Check />
                            <span className="text-[0.9375rem] leading-snug text-muted">{f}</span>
                          </li>
                        ))}
                      </ul>
                      <Link href={upgradeHref} className={`btn ui-round btn-lg w-full ${plan.highlight ? 'btn-primary' : 'btn-secondary'}`}>{plan.cta}</Link>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerGrid>
          </div>
        </section>

        {/* ── Testimonials ─────────────────────────────────────────── */}
        <section className="border-b border-hairline bg-soft py-20 sm:py-28">
          <div className={WRAP}>
            <SectionHead eyebrow="Testimonials">Vendors love it.</SectionHead>
            <Testimonials />
          </div>
        </section>

        {/* ── FAQ ──────────────────────────────────────────────────── */}
        <section id="faq" className="border-b border-hairline py-20 sm:py-28">
          <div className="mx-auto w-full max-w-3xl px-[var(--gutter)]">
            <SectionHead eyebrow="FAQ">Common questions.</SectionHead>
            <FadeUp delay={0.1}>
              <div className="border-t border-hairline">
                {FAQS.map((faq, i) => {
                  const isOpen = openFaq === i;
                  return (
                    <div key={i} className="border-b border-hairline">
                      <h3>
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : i)}
                          aria-expanded={isOpen}
                          aria-controls={`faq-panel-${i}`}
                          id={`faq-button-${i}`}
                          className="flex min-h-[4rem] w-full items-center justify-between gap-6 py-4 text-left"
                        >
                          <span className="text-[1.0625rem] font-medium tracking-[-0.01em] text-ink">{faq.q}</span>
                          <span aria-hidden="true" className={`flex-shrink-0 text-2xl font-light leading-none text-muted transition-transform duration-300 ${isOpen ? 'rotate-45' : ''}`}>+</span>
                        </button>
                      </h3>
                      <div
                        id={`faq-panel-${i}`}
                        role="region"
                        aria-labelledby={`faq-button-${i}`}
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
                      >
                        <div className="overflow-hidden">
                          <p className="pb-6 pr-10 text-[0.9375rem] leading-relaxed text-muted">{faq.a}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </FadeUp>
          </div>
        </section>

        {/* ── Partner Programme ────────────────────────────────────── */}
        <section id="partners" className="border-b border-hairline py-20 sm:py-28">
          <div className={`${WRAP} grid grid-cols-1 items-start gap-14 lg:grid-cols-2 lg:gap-24`}>
            <FadeUp>
              <p className={EYEBROW}>Partner Programme</p>
              <h2 className={`${H2} mb-6`}>Earn by referring<br />vendors to Kuxtoma.</h2>
              <p className="mb-10 max-w-md text-[1.0625rem] leading-relaxed text-muted">
                Are you a creator, consultant, or networker? Join our partner programme and earn a commission every time a vendor you refer subscribes to a paid plan, with no cap on your earnings.
              </p>
              <dl className="mb-10 border-t border-hairline">
                {PARTNER_STATS.map(({ stat, label }) => (
                  <div key={stat} className="flex items-center gap-6 border-b border-hairline py-5">
                    <dd className="tnum w-20 flex-shrink-0 text-[2rem] font-medium leading-none tracking-[-0.03em] text-ink">{stat}</dd>
                    <dt className="text-[0.9375rem] text-muted">{label}</dt>
                  </div>
                ))}
              </dl>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link href="/influencer/register" className="btn ui-round btn-primary btn-lg">Become a Partner</Link>
                <Link href="/partners" className="btn ui-round btn-secondary btn-lg"><span className="btn-label">Learn More <svg className="btn-arrow" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span></Link>
              </div>
            </FadeUp>

            <StaggerGrid className="border-t border-hairline">
              {PARTNER_STEPS.map((step, i) => (
                <StaggerItem key={step.n} index={i}>
                  <div className="flex items-start gap-6 border-b border-hairline py-7">
                    <span className="tnum w-10 flex-shrink-0 text-[1.5rem] font-light leading-none tracking-[-0.03em] text-muted">{step.n}</span>
                    <div>
                      <h3 className="mb-2 text-[1.0625rem] font-medium tracking-[-0.01em] text-ink">{step.title}</h3>
                      <p className="text-[0.9375rem] leading-relaxed text-muted">{step.desc}</p>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </section>

        {/* ── Final CTA ────────────────────────────────────────────── */}
        <section className="bg-deep px-[var(--gutter)] py-24 text-[#F3F3EF] sm:py-32">
          <div className="mx-auto max-w-3xl text-center">
            <FadeUp>
              <p className="mb-6 text-[0.78rem] font-medium uppercase tracking-[0.14em] text-[#A0A0A8]">Start Today</p>
              <h2 className="mb-8 text-[clamp(2.4rem,6vw,4.5rem)] font-medium leading-none tracking-[-0.04em]">Your store is<br />one click away.</h2>
              <p className="mx-auto mb-10 max-w-md text-[1.0625rem] leading-relaxed text-[#A0A0A8]">
                No monthly fees to get started. Register your store, add products, and start receiving orders, all in under an hour.
              </p>
              <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href="/vendor/register" className="btn ui-round btn-light btn-lg w-full sm:w-auto">Open a Store for Free</Link>
                <a href="#features" className="btn ui-round btn-outline-light btn-lg w-full sm:w-auto">Learn More</a>
              </div>
            </FadeUp>
          </div>
        </section>

        {/* ── Footer ───────────────────────────────────────────────── */}
        <footer className="border-t border-hairline py-14 sm:py-16">
          <div className={WRAP}>
            <div className="mb-12 grid grid-cols-2 gap-10 md:grid-cols-4">
              <div className="col-span-2 md:col-span-1">
                <ThemedLogo className="mb-4 h-6 w-auto object-contain" />
                <p className="max-w-xs text-[0.9375rem] leading-relaxed text-muted">
                  The multi-vendor commerce platform built for modern African businesses.
                </p>
              </div>
              {[['Platform', FOOTER_PLATFORM, true], ['Product', FOOTER_PRODUCT, false], ['Legal', FOOTER_LEGAL, true]].map(([title, items, internal]) => (
                <nav key={title as string} aria-label={title as string}>
                  <p className="field-label mb-4">{title as string}</p>
                  <ul className="space-y-3">
                    {(items as string[][]).map(([l, h]) => (
                      <li key={l}>
                        {internal
                          ? <Link href={h} className="link-draw text-[0.9375rem] text-muted transition-colors hover:text-ink">{l}</Link>
                          : <a href={h} className="link-draw text-[0.9375rem] text-muted transition-colors hover:text-ink">{l}</a>}
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
            <div className="flex flex-col items-center justify-between gap-4 border-t border-hairline pt-8 sm:flex-row">
              <p className="tnum text-[0.875rem] text-muted">© {new Date().getFullYear()} Kuxtoma. All rights reserved.</p>
              {socials.length > 0 && (
                <div className="flex items-center gap-1">
                  {socials.map((x) => (
                    <a key={x.key} href={platformConfig?.[x.key] as string} target="_blank" rel="noopener noreferrer" aria-label={x.label}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors hover:text-ink">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill={x.fill ? 'currentColor' : 'none'} stroke={x.fill ? undefined : 'currentColor'} strokeWidth={x.fill ? undefined : 1.5}>{x.path}</svg>
                    </a>
                  ))}
                </div>
              )}
              <p className="text-[0.875rem] text-muted">Built for African commerce.</p>
            </div>
          </div>
        </footer>

        <WhatsAppWidget />
        <ScrollToTop />
      </div>
    </>
  );
}
