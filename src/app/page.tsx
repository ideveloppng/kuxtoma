'use client';

import { useState, useEffect } from 'react';
import { getPlatformPaymentConfig } from '../lib/firestore';
import type { PlatformPaymentConfig } from '../lib/types';
import { BILLING_PERIODS, type BillingPeriodId, calcPrice, formatNaira, totalBilledLabel } from '../lib/billingPeriods';
import { motion } from 'framer-motion';
import Link from 'next/link';
import Image from 'next/image';
import SiteHeader from '../components/SiteHeader';
import { FadeUp, StaggerGrid, StaggerItem } from '../components/landing/ScrollReveal';
import Marquee from '../components/landing/Marquee';
import Testimonials from '../components/landing/Testimonials';
import WhatsAppWidget from '../components/WhatsAppWidget';
import ScrollToTop from '../components/ScrollToTop';

// ─── Hero slideshow images ────────────────────────────────────────────────────

const HERO_IMAGES = [
  '/hero-background.jpg',
  '/hero-background2.jpg',
  '/hero-background3.jpg',
  '/hero-background5.jpg',
];

// ─── Static data ──────────────────────────────────────────────────────────────

const TRUSTED = [
  'Adaeze Boutique', 'TechMart NG', 'FarmFresh Kano', 'StyleHouse Abuja',
  'EduBooks Ltd', 'GlowSkin Co.', 'CraftedNG', 'SpiceRouteNG', 'UrbanWear PH', 'AgriMart Jos',
];

const FEATURES = [
  { label: 'Custom Storefronts', desc: 'Every vendor gets a dedicated URL, logo, banner, and product catalogue.', icon: 'store' },
  { label: 'Product Management', desc: 'Create, edit, and organise unlimited products with images and stock tracking.', icon: 'package' },
  { label: 'Order Processing',   desc: 'Real-time order feeds with status updates — Pending to Delivered.', icon: 'clipboard' },
  { label: 'Bank Transfer',      desc: 'Customers upload receipts; vendors verify and confirm. Zero gateway fees.', icon: 'bank' },
  { label: 'Online Payments',    desc: 'Plug in Paystack or Stripe keys and accept card payments instantly.', icon: 'card' },
  { label: 'Customer Directory', desc: 'Every customer who shops with you is logged and searchable.', icon: 'users' },
  { label: 'Admin Oversight',    desc: 'Platform-wide vendor approval, suspension, and transaction monitoring.', icon: 'shield' },
  { label: 'Multi-Tenancy',      desc: 'Hundreds of independent stores — each isolated and independently configured.', icon: 'grid' },
];

const STEPS = [
  { n: '01', title: 'Apply as a Vendor', desc: 'Fill in your business name, category, and upload registration documents. Takes under two minutes.' },
  { n: '02', title: 'Get Approved',       desc: 'Admin reviews your application. Once approved, your storefront goes live instantly.' },
  { n: '03', title: 'Add Products',       desc: 'Upload product images, set prices, and manage stock from your vendor dashboard.' },
  { n: '04', title: 'Start Selling',      desc: 'Share your store link. Customers browse, add to cart, and pay — online or via bank transfer.' },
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

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformPaymentConfig | null>(null);
  const [heroSlide, setHeroSlide] = useState(0);
  const [cardPeriods, setCardPeriods] = useState<Record<string, BillingPeriodId>>({});

  useEffect(() => {
    getPlatformPaymentConfig().then(setPlatformConfig).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      setHeroSlide((i) => (i + 1) % HERO_IMAGES.length);
    }, 5000);
    return () => clearInterval(t);
  }, []);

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
      <SiteHeader />
      <div className="bg-[#F5F5F5] flex flex-col" style={{ overflowX: 'clip' }}>

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="relative bg-[#080808] overflow-hidden min-h-screen flex items-center justify-center">
        {/* Background slideshow */}
        {HERO_IMAGES.map((src, i) => (
          <Image
            key={src}
            src={src}
            alt=""
            fill
            sizes="100vw"
            className="object-cover object-center grayscale transition-opacity duration-[1500ms] ease-in-out"
            style={{ opacity: i === heroSlide ? 0.55 : 0 }}
            priority={i === 0}
          />
        ))}
        {/* Layered overlays — base dark + centre vignette + bottom fade */}
        <div className="absolute inset-0 bg-black/85" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_80%_at_50%_50%,transparent_30%,rgba(0,0,0,0.75)_100%)]" />
        <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-[#080808] to-transparent" />

        {/* Kuxtoma icon watermarks — desktop only */}
        {(
          [
            { top: '6%',    left: '4%',   size: 72,  opacity: 0.04 },
            { top: '10%',   right: '3%',  size: 100, opacity: 0.05 },
            { top: '55%',   left: '2%',   size: 56,  opacity: 0.03 },
            { top: '65%',   right: '5%',  size: 84,  opacity: 0.04 },
            { bottom: '8%', left: '20%',  size: 64,  opacity: 0.03 },
            { top: '40%',   right: '20%', size: 48,  opacity: 0.03 },
            { bottom: '14%',right: '36%', size: 90,  opacity: 0.04 },
            { top: '78%',   left: '50%',  size: 60,  opacity: 0.03 },
          ] as Array<{ top?: string; bottom?: string; left?: string; right?: string; size: number; opacity: number }>
        ).map((w, i) => (
          <div
            key={i}
            className="hidden lg:block absolute pointer-events-none select-none"
            style={{ top: w.top, bottom: w.bottom, left: w.left, right: w.right, opacity: w.opacity }}
          >
            <Image src="/icon-white.png" alt="" width={w.size} height={w.size} className="object-contain" loading="lazy" />
          </div>
        ))}

        {/* Centred content */}
        <div
          className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 py-32 flex flex-col items-center text-center"
          style={{ animation: 'heroIn 0.4s cubic-bezier(0.22,1,0.36,1) both' }}
        >
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/40 mb-7">
            Free for Nigerian business owners
          </p>

          <h1 className="font-bold tracking-tighter text-white leading-[1.1] mb-8">
            {/* Desktop */}
            <span className="hidden sm:block text-[clamp(44px,7vw,96px)]">Your business is bigger</span>
            <span className="hidden sm:block text-[clamp(44px,7vw,96px)] text-white/25">than your DMs.</span>
            {/* Mobile */}
            <span className="block sm:hidden text-[clamp(44px,7vw,96px)]">Your business is</span>
            <span className="block sm:hidden text-[clamp(44px,7vw,96px)] text-white/25">bigger than</span>
            <span className="block sm:hidden text-[clamp(44px,7vw,96px)] text-white/25">your DMs.</span>
          </h1>

          <p className="text-[15px] text-white/45 max-w-lg mb-10 leading-relaxed">
            Build a free online store in 2 minutes — products, payments, orders, and WhatsApp support, all in one place. No developer. No wahala.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 w-full sm:w-auto">
            <Link href="/vendor/register" className="w-full sm:w-auto text-center bg-[#7C3AED] text-white px-8 py-4 text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-[#6D28D9] transition-colors">
              Open a Store — Free
            </Link>
            <a href="#how-it-works" className="w-full sm:w-auto text-center border border-white/20 text-white px-8 py-4 text-[11px] font-bold uppercase tracking-[0.2em] hover:border-white/50 transition-colors">
              See How It Works
            </a>
          </div>

          <div className="flex items-center justify-center gap-10 sm:gap-16 mt-14 pt-8 border-t border-white/10 w-full flex-wrap">
            {[['0%', 'Commission'], ['< 24h', 'Approval time'], ['2 min', 'To set up']].map(([val, label]) => (
              <div key={label} className="text-center">
                <p className="text-2xl sm:text-3xl font-bold tracking-tighter text-white">{val}</p>
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/35 mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2">
          <motion.div animate={{ y: [0, 8, 0] }} transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }} className="w-px h-8 bg-white/20 mx-auto" />
        </div>
      </section>

      {/* ── Trusted By ───────────────────────────────────────────────── */}
      <section className="bg-[#F5F5F5] border-b border-[#E5E5E5] py-7 overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-16 mb-5">
          <p className="text-[9px] font-bold uppercase tracking-widest text-[#BBBBBB]">Trusted By</p>
        </div>
        <Marquee items={TRUSTED} />
      </section>

      {/* ── Features ─────────────────────────────────────────────────── */}
      <section id="features" className="bg-white border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Features</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">
              Everything a vendor needs.<br />Nothing they don&apos;t.
            </h2>
          </FadeUp>
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E5E5]">
            {FEATURES.map((f, i) => (
              <StaggerItem key={f.label} index={i}>
                <div className="bg-white px-5 sm:px-6 py-7 sm:py-8 h-full group hover:bg-[#FAFAFA] transition-colors">
                  <div className="w-9 h-9 border border-[#E5E5E5] flex items-center justify-center mb-5 text-[#0A0A0A] group-hover:border-accent group-hover:bg-accent group-hover:text-white transition-all duration-200">
                    {ICONS[f.icon]}
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-2.5">{f.label}</p>
                  <p className="text-sm text-[#737373] leading-relaxed">{f.desc}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* ── How It Works ─────────────────────────────────────────────── */}
      <section id="how-it-works" className="bg-[#F5F5F5] border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">How It Works</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">Live in four steps.</h2>
          </FadeUp>
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E5E5]">
            {STEPS.map((step, i) => (
              <StaggerItem key={step.n} index={i}>
                <div className="bg-white px-5 sm:px-6 py-7 sm:py-8 h-full relative overflow-hidden">
                  <p className="text-[52px] font-bold tracking-tighter text-[#F0F0F0] leading-none absolute top-3 right-4 pointer-events-none select-none">
                    {step.n}
                  </p>
                  <div className="relative z-10">
                    <div className="w-9 h-9 bg-accent flex items-center justify-center mb-5">
                      <span className="text-white text-[11px] font-bold">{step.n}</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-3">{step.title}</p>
                    <p className="text-sm text-[#737373] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* ── Photo Strip ──────────────────────────────────────────────── */}
      <section className="bg-[#080808] border-b border-white/10 overflow-hidden">
        <div className="flex h-36 sm:h-44 md:h-56">
          {[
            'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
            'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
            'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=600&q=80',
            'https://images.unsplash.com/photo-1585386959984-a4155224a1ad?auto=format&fit=crop&w=600&q=80',
            'https://images.unsplash.com/photo-1468495244123-6c6c332eeece?auto=format&fit=crop&w=600&q=80',
          ].map((src, i) => (
            <motion.div
              key={src}
              className={`relative overflow-hidden border-r border-white/10 last:border-r-0 ${i >= 3 ? 'hidden sm:block' : ''}`}
              style={{ flex: 1 }}
              whileHover={{ flex: 2 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <Image src={src} alt="" fill className="object-cover opacity-60 hover:opacity-80 transition-opacity duration-300 grayscale hover:grayscale-0" />
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Pricing ──────────────────────────────────────────────────── */}
      <section id="pricing" className="bg-white border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-10 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Pricing</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">Simple, transparent plans.</h2>
          </FadeUp>

          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
            {[
              { name: 'Starter',    baseMonthly: null,  planId: 'starter',    highlight: false, badge: null,           features: ['1 storefront', 'Up to 20 products', 'Bank transfer payments', 'Order management', 'Customer directory', 'Slug URL (kuxtoma.com/slug)'], cta: 'Get Started', href: '/vendor/register' },
              { name: 'Growth',     baseMonthly: 8999,  planId: 'growth',     highlight: true,  badge: 'Most Popular', features: ['Everything in Starter', 'Unlimited products', 'Online payments (Paystack / Stripe)', 'Priority approval', 'Analytics dashboard', 'Subdomain URL (store.kuxtoma.com)'], cta: 'Get Started', href: '/vendor/register' },
              { name: 'Premium',    baseMonthly: 15999, planId: 'premium',    highlight: false, badge: 'All Features', features: ['Everything in Growth', 'Custom domain', 'SEO tools', 'Advanced analytics', 'Priority support', 'White-glove onboarding'], cta: 'Get Started', href: '/vendor/register' },
              { name: 'Enterprise', baseMonthly: null,  planId: 'enterprise', highlight: false, badge: null,           features: ['Multiple storefronts', 'Dedicated account manager', 'Custom integrations', 'SLA & uptime guarantee', 'White-label option'], cta: 'Contact Us', href: '/contact' },
            ].map((plan, i) => {
              const selectedPeriodId = (cardPeriods[plan.name] ?? 'monthly') as BillingPeriodId;
              const pricing = plan.baseMonthly ? calcPrice(plan.baseMonthly, selectedPeriodId) : null;
              const isMonthly = selectedPeriodId === 'monthly';
              const upgradeHref = plan.baseMonthly
                ? `${plan.href}${selectedPeriodId !== 'monthly' ? `?period=${selectedPeriodId}` : ''}`
                : plan.href;
              return (
                <StaggerItem key={plan.name} index={i}>
                  <div className={`px-6 sm:px-8 py-8 sm:py-10 flex flex-col h-full border ${plan.highlight ? 'bg-accent text-white border-accent' : 'bg-white border-[#E5E5E5]'}`}>
                    {/* Badge row */}
                    <div className="flex items-center justify-between gap-2 mb-5">
                      {plan.badge
                        ? <span className={`text-[9px] font-bold uppercase tracking-widest px-3 py-1 ${plan.highlight ? 'text-accent bg-white' : 'text-white bg-accent'}`}>{plan.badge}</span>
                        : <span />}
                      {pricing && !isMonthly && pricing.period.savingsBadge && (
                        <span className="text-[8px] font-bold uppercase tracking-widest px-2 py-1 bg-[#7C3AED] text-white whitespace-nowrap">{pricing.period.savingsBadge}</span>
                      )}
                    </div>

                    <p className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${plan.highlight ? 'text-white/60' : 'text-[#737373]'}`}>{plan.name}</p>

                    {/* Billing period tabs — only for paid plans */}
                    {plan.baseMonthly && (
                      <div className={`flex gap-px mb-4 border ${plan.highlight ? 'border-white/20' : 'border-[#E5E5E5]'}`}>
                        {BILLING_PERIODS.map((p) => {
                          const active = selectedPeriodId === p.id;
                          return (
                            <button
                              key={p.id}
                              onClick={() => setCardPeriods((prev) => ({ ...prev, [plan.name]: p.id }))}
                              className={`flex-1 py-1.5 text-[8px] font-bold uppercase tracking-wider transition-colors ${
                                plan.highlight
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

                    {/* Price */}
                    <div className="flex items-baseline gap-1 mb-1">
                      <span className={`text-3xl sm:text-4xl font-bold tracking-tighter ${plan.highlight ? 'text-white' : 'text-[#0A0A0A]'}`}>
                        {pricing ? formatNaira(pricing.perMonth) : plan.name === 'Starter' ? 'Free' : 'Custom'}
                      </span>
                      <span className={`text-sm ${plan.highlight ? 'text-white/50' : 'text-[#737373]'}`}>
                        {pricing ? pricing.period.billedSuffix : plan.name === 'Starter' ? 'forever' : 'contact us'}
                      </span>
                    </div>
                    {pricing && !isMonthly && (
                      <p className={`text-[11px] mb-1 ${plan.highlight ? 'text-white/50' : 'text-[#737373]'}`}>
                        {formatNaira(pricing.total)} {totalBilledLabel(selectedPeriodId)}
                      </p>
                    )}

                    <div className={`w-8 h-px my-5 sm:my-6 ${plan.highlight ? 'bg-white/20' : 'bg-[#E5E5E5]'}`} />
                    <ul className="space-y-3 flex-1 mb-7 sm:mb-8">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <span className={`text-xs mt-0.5 ${plan.highlight ? 'text-white/60' : 'text-[#737373]'}`}>—</span>
                          <span className={`text-sm ${plan.highlight ? 'text-white/80' : 'text-[#737373]'}`}>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <Link href={upgradeHref} className={`w-full text-center py-3 text-[10px] font-bold uppercase tracking-[0.2em] border transition-colors ${plan.highlight ? 'border-white text-white hover:bg-white hover:text-black' : 'border-[#E5E5E5] text-[#0A0A0A] hover:border-black'}`}>
                      {plan.cta}
                    </Link>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </div>
      </section>

      {/* ── Testimonials ─────────────────────────────────────────────── */}
      <section className="bg-[#F5F5F5] border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Testimonials</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">Vendors love it.</h2>
          </FadeUp>
          <Testimonials />
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────── */}
      <section id="faq" className="bg-white border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-3xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">FAQ</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">Common questions.</h2>
          </FadeUp>
          <FadeUp delay={0.1}>
            <div className="border border-[#E5E5E5]">
              {FAQS.map((faq, i) => (
                <div key={i} className={i !== FAQS.length - 1 ? 'border-b border-[#E5E5E5]' : ''}>
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full text-left px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 hover:bg-[#F5F5F5] transition-colors"
                  >
                    <p className="text-sm font-bold text-[#0A0A0A]">{faq.q}</p>
                    <motion.span
                      animate={{ rotate: openFaq === i ? 45 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="text-xl text-[#737373] font-light flex-shrink-0 leading-none"
                    >
                      +
                    </motion.span>
                  </button>
                  <div className={`overflow-hidden transition-all duration-300 ease-in-out ${openFaq === i ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
                    <p className="px-5 sm:px-6 pb-5 text-sm text-[#737373] leading-relaxed">{faq.a}</p>
                  </div>
                </div>
              ))}
            </div>
          </FadeUp>
        </div>
      </section>

      {/* ── Influencer Partner Programme ─────────────────────────── */}
      <section id="partners" className="bg-white border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">

            {/* Left: copy */}
            <FadeUp>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Partner Programme</p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A] mb-5 leading-none">
                Earn by referring<br />vendors to Kuxtoma.
              </h2>
              <p className="text-sm text-[#737373] leading-relaxed mb-8 max-w-md">
                Are you a creator, consultant, or networker? Join our partner programme and earn a commission every time a vendor you refer subscribes to a paid plan — with no cap on your earnings.
              </p>

              <div className="space-y-0 mb-8 border border-[#E5E5E5]">
                {[
                  { stat: '30%', label: 'Commission rate on plan revenue' },
                  { stat: '₦0',  label: 'Cost to join the programme' },
                  { stat: '14d', label: 'Hold period before payout' },
                ].map(({ stat, label }) => (
                  <div key={stat} className="flex items-center gap-5 px-5 py-4 border-b border-[#E5E5E5] last:border-b-0">
                    <span className="text-2xl font-bold tracking-tighter text-[#0A0A0A] w-14 flex-shrink-0">{stat}</span>
                    <span className="text-[10px] text-[#737373] uppercase tracking-widest font-bold">{label}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  href="/influencer/register"
                  className="inline-flex items-center justify-center bg-accent text-white px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors"
                >
                  Become a Partner
                </Link>
                <Link
                  href="/partners"
                  className="inline-flex items-center justify-center border border-[#E5E5E5] text-[#737373] px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:border-black hover:text-[#0A0A0A] transition-colors"
                >
                  Learn More →
                </Link>
              </div>
            </FadeUp>

            {/* Right: how it works */}
            <StaggerGrid className="grid grid-cols-1 gap-px bg-[#E5E5E5]">
              {[
                { n: '01', title: 'Sign up free',       desc: 'Create a partner account in under a minute. No approval required — you get a unique referral code immediately.' },
                { n: '02', title: 'Share your link',    desc: 'Send your referral link to potential vendors. When they sign up and pay for a plan, you get credit automatically.' },
                { n: '03', title: 'Track commissions',  desc: 'Your partner dashboard shows every referred vendor, each commission amount, and its current status in real time.' },
                { n: '04', title: 'Get paid',           desc: 'Once your hold period clears, commissions are confirmed. Admin sends payouts directly to your bank account.' },
              ].map((step, i) => (
                <StaggerItem key={step.n} index={i}>
                  <div className="bg-white hover:bg-[#FAFAFA] transition-colors px-6 py-6 flex items-start gap-4">
                    <div className="w-8 h-8 bg-accent flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-[10px] font-bold text-white">{step.n}</span>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1.5">{step.title}</p>
                      <p className="text-[12px] text-[#737373] leading-relaxed">{step.desc}</p>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </div>
      </section>

      {/* ── Final CTA ────────────────────────────────────────────────── */}
      <section className="bg-[#080808] relative overflow-hidden px-5 sm:px-8 lg:px-16 py-20 sm:py-28">
        <Image
          src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1920&q=80"
          alt=""
          fill
          className="object-cover opacity-15 grayscale"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        <div className="relative z-10 max-w-3xl mx-auto text-center">
          <FadeUp>
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-5 sm:mb-6">Start Today</p>
            <h2 className="text-3xl sm:text-4xl lg:text-6xl font-bold tracking-tighter text-white leading-none mb-6 sm:mb-8">
              Your store is<br />one click away.
            </h2>
            <p className="text-sm text-white/50 max-w-md mx-auto mb-8 sm:mb-10 leading-relaxed">
              No monthly fees to get started. Register your store, add products, and start receiving orders — all in under an hour.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto">
                <Link href="/vendor/register" className="flex items-center justify-center bg-white text-black px-7 sm:px-8 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-white/90 transition-colors w-full">
                  Open a Store — Free
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto">
                <a href="#features" className="flex items-center justify-center border border-white/20 text-white px-7 sm:px-8 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:border-white/50 transition-colors w-full">
                  Learn More
                </a>
              </motion.div>
            </div>
          </FadeUp>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────────────── */}
      <footer className="bg-black border-t border-white/10 px-5 sm:px-8 lg:px-16 py-10 sm:py-12">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10 sm:mb-12">
            <div className="col-span-2 md:col-span-1">
              <Image src="/logo-white.png" alt="Kuxtoma" width={100} height={28} className="h-6 w-auto object-contain mb-3" />
              <p className="text-[11px] text-white/40 leading-relaxed">
                The multi-vendor commerce platform built for modern African businesses.
              </p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 mb-4">Platform</p>
              <ul className="space-y-2.5">
                {[
                  ['Open a Store', '/vendor/register'],
                  ['Vendor Login', '/vendor'],
                  ['Partner Programme', '/partners'],
                  ['Become a Partner', '/influencer/register'],
                  ['Partner Login', '/influencer'],
                ].map(([l, h]) => (
                  <li key={l}><Link href={h} className="text-[11px] text-white/50 hover:text-white transition-colors">{l}</Link></li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 mb-4">Product</p>
              <ul className="space-y-2.5">
                {[['Features', '/#features'], ['How It Works', '/#how-it-works'], ['Pricing', '/#pricing'], ['FAQ', '/#faq'], ['Contact', '/contact']].map(([l, h]) => (
                  <li key={l}><a href={h} className="text-[11px] text-white/50 hover:text-white transition-colors">{l}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/30 mb-4">Legal</p>
              <ul className="space-y-2.5">
                {[['Privacy Policy', '/legal/privacy'], ['Terms of Service', '/legal/terms'], ['Cookie Policy', '/legal/cookies']].map(([l, h]) => (
                  <li key={l}><Link href={h} className="text-[11px] text-white/50 hover:text-white transition-colors">{l}</Link></li>
                ))}
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 pt-6 sm:pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-[11px] text-white/30">© {new Date().getFullYear()} Kuxtoma. All rights reserved.</p>

            {/* Social icons — shown only when admin has set them */}
            {platformConfig && (
              <div className="flex items-center gap-4">
                {platformConfig.socialInstagram && (
                  <a href={platformConfig.socialInstagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram"
                    className="text-white/30 hover:text-white transition-colors">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.5" fill="currentColor"/>
                    </svg>
                  </a>
                )}
                {platformConfig.socialTiktok && (
                  <a href={platformConfig.socialTiktok} target="_blank" rel="noopener noreferrer" aria-label="TikTok"
                    className="text-white/30 hover:text-white transition-colors">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.77 1.52V6.76a4.85 4.85 0 01-1-.07z"/>
                    </svg>
                  </a>
                )}
                {platformConfig.socialTwitter && (
                  <a href={platformConfig.socialTwitter} target="_blank" rel="noopener noreferrer" aria-label="X / Twitter"
                    className="text-white/30 hover:text-white transition-colors">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                  </a>
                )}
                {platformConfig.socialFacebook && (
                  <a href={platformConfig.socialFacebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook"
                    className="text-white/30 hover:text-white transition-colors">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                    </svg>
                  </a>
                )}
                {platformConfig.socialYoutube && (
                  <a href={platformConfig.socialYoutube} target="_blank" rel="noopener noreferrer" aria-label="YouTube"
                    className="text-white/30 hover:text-white transition-colors">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                    </svg>
                  </a>
                )}
                {platformConfig.socialLinkedin && (
                  <a href={platformConfig.socialLinkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"
                    className="text-white/30 hover:text-white transition-colors">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                    </svg>
                  </a>
                )}
              </div>
            )}

            <p className="text-[11px] text-white/30">Built for African commerce.</p>
          </div>
        </div>
      </footer>

      <WhatsAppWidget />
      <ScrollToTop />

      <style>{`
        @keyframes heroIn {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
    </>
  );
}
