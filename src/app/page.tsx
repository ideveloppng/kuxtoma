'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useRef } from 'react';
import { getPlatformPaymentConfig } from '../lib/firestore';
import type { PlatformPaymentConfig } from '../lib/types';
import { motion, AnimatePresence, useMotionValue, useSpring, useMotionTemplate, useTransform } from 'framer-motion';
import Link from 'next/link';
import Image from 'next/image';
import SiteHeader from '../components/SiteHeader';
import { FadeUp, StaggerGrid, StaggerItem } from '../components/landing/ScrollReveal';
import Marquee from '../components/landing/Marquee';
import Testimonials from '../components/landing/Testimonials';
import WhatsAppWidget from '../components/WhatsAppWidget';
import ScrollToTop from '../components/ScrollToTop';
import StorePreviewMockup from '../components/landing/StorePreviewMockup';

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

  useEffect(() => {
    getPlatformPaymentConfig().then(setPlatformConfig).catch(() => {});
  }, []);

  // ── Hero mouse tracking ────────────────────────────────────────────────────
  const heroRef = useRef<HTMLElement>(null);
  const rawX = useMotionValue(50);
  const rawY = useMotionValue(50);
  const spotX = useSpring(rawX, { stiffness: 60, damping: 20, mass: 0.5 });
  const spotY = useSpring(rawY, { stiffness: 60, damping: 20, mass: 0.5 });
  const spotlight = useMotionTemplate`radial-gradient(480px circle at ${spotX}% ${spotY}%, rgba(107,108,244,0.16) 0%, transparent 70%)`;
  const tiltX = useTransform(spotY, [0, 100], [3, -3]);
  const tiltY = useTransform(spotX, [0, 100], [-4, 4]);

  function onHeroMouseMove(e: React.MouseEvent<HTMLElement>) {
    const rect = heroRef.current?.getBoundingClientRect();
    if (!rect) return;
    rawX.set(((e.clientX - rect.left) / rect.width) * 100);
    rawY.set(((e.clientY - rect.top) / rect.height) * 100);
  }
  function onHeroMouseLeave() {
    rawX.set(50);
    rawY.set(50);
  }

  return (
    <>
      <SiteHeader heroMode />
      <div className="bg-[#F5F5F5] flex flex-col overflow-x-hidden">

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section
        ref={heroRef}
        onMouseMove={onHeroMouseMove}
        onMouseLeave={onHeroMouseLeave}
        className="relative bg-[#080808] overflow-hidden min-h-[93vh] flex flex-col"
      >
        {/* Static purple glow — left */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse 70% 90% at -5% 50%, rgba(107,108,244,0.22) 0%, transparent 65%)' }}
        />
        {/* Cursor spotlight */}
        <motion.div className="absolute inset-0 pointer-events-none z-0" style={{ background: spotlight }} />

        {/* Pills + CTA */}
        <div className="relative z-10 flex-1 flex items-center px-4 sm:px-8 lg:px-12 py-8 sm:py-10">
          <div className="w-full max-w-6xl mx-auto flex items-start gap-6 xl:gap-10">

            {/* Left: pills + CTAs + stats */}
            <div className="flex-1 min-w-0">

              {/* Pill row — 3D tilt on mouse */}
              <motion.div
                className="flex flex-col lg:flex-row items-stretch gap-4 lg:gap-0"
                style={{ rotateX: tiltX, rotateY: tiltY, transformPerspective: 1200 }}
              >

                {/* Left pill — Setup */}
                <div className="rounded-[36px] sm:rounded-[52px] bg-[#3D35C0] flex flex-col overflow-hidden lg:w-[38%] lg:flex-shrink-0 lg:z-10">
                  <div className="px-8 sm:px-10 pt-10 sm:pt-12 pb-5 sm:pb-7">
                    <h1 className="text-5xl sm:text-6xl lg:text-[5rem] xl:text-[5.5rem] font-black text-white leading-none tracking-tight">
                      Setup
                    </h1>
                  </div>
                  <div className="h-[2px] bg-[#080808]" />
                  <div className="flex-1 px-8 sm:px-10 py-6 sm:py-8">
                    <p className="text-white/65 text-sm sm:text-[15px] leading-relaxed">
                      The easiest way to setup your storefront, manage products, accept payments, and manage orders - all in one place.
                    </p>
                  </div>
                </div>

                {/* Right pill — Sell & Scale */}
                <div className="rounded-[36px] sm:rounded-[52px] bg-accent flex flex-col overflow-hidden flex-1 lg:-ml-8">
                  <div className="px-8 sm:px-10 lg:pl-14 pt-10 sm:pt-12 pb-5 sm:pb-7">
                    <h1 className="text-4xl sm:text-5xl lg:text-[5rem] xl:text-[5.5rem] font-black text-white leading-none tracking-tight">
                      Sell &amp; Scale
                    </h1>
                  </div>
                  <div className="h-[2px] bg-[#080808]" />
                  <div className="flex-1 px-8 sm:px-10 lg:pl-14 py-6 sm:py-8 flex items-center gap-4">
                    <Image src="/icon-white.png" alt="Kuxtoma" width={36} height={36} className="w-8 h-8 object-contain flex-shrink-0" />
                    <p className="text-white/65 text-sm sm:text-[15px] leading-relaxed">
                      Reach more customers and grow your revenue with powerful sales tools.
                    </p>
                  </div>
                </div>
              </motion.div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mt-8 sm:mt-10">
              <Link
                href="/vendor/register"
                className="w-full sm:w-auto text-center bg-accent text-white px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors"
              >
                Open a Store — Free
              </Link>
              <a
                href="#how-it-works"
                className="w-full sm:w-auto text-center border border-white/20 text-white px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:border-white/50 transition-colors"
              >
                See How It Works
              </a>
            </div>

            {/* Stats */}
            <div className="flex items-center gap-8 sm:gap-12 mt-8 sm:mt-10 border-t border-white/10 pt-6 sm:pt-8 flex-wrap">
              {[['0%', 'Commission'], ['< 24h', 'Approval time'], ['2 min', 'To set up']].map(([val, label]) => (
                <div key={label}>
                  <p className="text-xl sm:text-2xl font-bold tracking-tighter text-white">{val}</p>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
            </div>{/* end left column */}

            {/* Store mockup — right side, xl+ only */}
            <div className="hidden xl:flex flex-shrink-0 w-[260px] 2xl:w-[290px]" style={{ height: '480px' }}>
              <StorePreviewMockup />
            </div>

          </div>{/* end outer flex */}
        </div>

        {/* Bottom URL */}
        <div className="relative z-10 px-4 sm:px-8 lg:px-12 pb-8 sm:pb-10">
          <p className="text-white/35 text-xs sm:text-sm font-medium tracking-wide">www.kuxtoma.com</p>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 hidden sm:block">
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
              { name: 'Starter',    price: 'Free',     period: 'forever',    highlight: false, badge: null,           features: ['1 storefront', 'Up to 20 products', 'Bank transfer payments', 'Order management', 'Customer directory', 'Slug URL (kuxtoma.com/slug)'], cta: 'Get Started',   href: '/vendor/register' },
              { name: 'Growth',     price: '₦8,999',   period: '/ month',    highlight: true,  badge: 'Most Popular', features: ['Everything in Starter', 'Unlimited products', 'Online payments (Paystack / Stripe)', 'Priority approval', 'Analytics dashboard', 'Subdomain URL (store.kuxtoma.com)'], cta: 'Coming Soon',   href: null },
              { name: 'Premium',    price: '₦15,999',  period: '/ month',    highlight: false, badge: 'All Features', features: ['Everything in Growth', 'Custom domain (yourstore.com)', 'SEO tools', 'Advanced analytics', 'Priority support', 'White-glove onboarding'], cta: 'Coming Soon',   href: null },
              { name: 'Enterprise', price: 'Custom',   period: 'contact us', highlight: false, badge: null,           features: ['Multiple storefronts', 'Dedicated account manager', 'Custom integrations', 'SLA & uptime guarantee', 'White-label option'], cta: 'Contact Us',    href: '/contact' },
            ].map((plan, i) => (
              <StaggerItem key={plan.name} index={i}>
                <div className={`px-6 sm:px-8 py-8 sm:py-10 flex flex-col h-full border ${plan.highlight ? 'bg-accent text-white border-accent' : 'bg-white border-[#E5E5E5]'}`}>
                  {plan.badge && <span className={`text-[9px] font-bold uppercase tracking-widest px-3 py-1 mb-6 w-fit ${plan.highlight ? 'text-accent bg-white' : 'text-white bg-accent'}`}>{plan.badge}</span>}
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${plan.highlight ? 'text-white/60' : 'text-[#737373]'}`}>{plan.name}</p>
                  <div className="flex items-baseline gap-1 mb-1">
                    <span className={`text-3xl sm:text-4xl font-bold tracking-tighter ${plan.highlight ? 'text-white' : 'text-[#0A0A0A]'}`}>{plan.price}</span>
                    <span className={`text-sm ${plan.highlight ? 'text-white/50' : 'text-[#737373]'}`}>{plan.period}</span>
                  </div>
                  <div className={`w-8 h-px my-5 sm:my-6 ${plan.highlight ? 'bg-white/20' : 'bg-[#E5E5E5]'}`} />
                  <ul className="space-y-3 flex-1 mb-7 sm:mb-8">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <span className={`text-xs mt-0.5 ${plan.highlight ? 'text-white/60' : 'text-[#737373]'}`}>—</span>
                        <span className={`text-sm ${plan.highlight ? 'text-white/80' : 'text-[#737373]'}`}>{f}</span>
                      </li>
                    ))}
                  </ul>
                  {plan.href ? (
                    <Link href={plan.href} className={`w-full text-center py-3 text-[10px] font-bold uppercase tracking-[0.2em] border transition-colors ${plan.highlight ? 'border-white text-white hover:bg-white hover:text-black' : 'border-[#E5E5E5] text-[#0A0A0A] hover:border-black'}`}>
                      {plan.cta}
                    </Link>
                  ) : (
                    <span className={`w-full text-center py-3 text-[10px] font-bold uppercase tracking-[0.2em] border cursor-default ${plan.highlight ? 'border-white/20 text-white/40' : 'border-[#E5E5E5] text-[#C0C0C0]'}`}>
                      {plan.cta}
                    </span>
                  )}
                </div>
              </StaggerItem>
            ))}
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
                  <AnimatePresence initial={false}>
                    {openFaq === i && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="overflow-hidden"
                      >
                        <p className="px-5 sm:px-6 pb-5 text-sm text-[#737373] leading-relaxed">{faq.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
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
              <p className="text-[13px] font-bold tracking-tighter text-white mb-3">KUXTOMA</p>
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
      </div>
    </>
  );
}
