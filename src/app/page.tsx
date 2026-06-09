'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import Image from 'next/image';
import SiteHeader from '../components/SiteHeader';
import { FadeUp, StaggerGrid, StaggerItem } from '../components/landing/ScrollReveal';
import Marquee from '../components/landing/Marquee';
import DashboardMockup from '../components/landing/DashboardMockup';
import Testimonials from '../components/landing/Testimonials';

// ─── Static data ──────────────────────────────────────────────────────────────

const TRUSTED = [
  'Adaeze Boutique', 'TechMart NG', 'FarmFresh Kano', 'StyleHouse Abuja',
  'EduBooks Ltd', 'GlowSkin Co.', 'CraftedNG', 'SpiceRouteNG', 'UrbanWear PH', 'AgriMart Jos',
];

const FEATURES = [
  { label: 'Custom Storefronts',    desc: 'Every vendor gets a dedicated URL, logo, banner, and product catalogue.', icon: 'store' },
  { label: 'Product Image Gallery', desc: 'Upload multiple photos per product. Preview, remove, and reorder before saving.', icon: 'images' },
  { label: 'Storefront Hero Slider',desc: 'An auto-advancing product carousel greets shoppers on every store — randomly refreshed each visit.', icon: 'slideshow' },
  { label: 'Wishlist',              desc: 'Customers save favourite products with a heart button, synced to their account.', icon: 'heart' },
  { label: 'Order Processing',      desc: 'Real-time order feeds with status updates — Pending to Delivered.', icon: 'clipboard' },
  { label: 'Bank Transfer',         desc: 'Customers upload receipts; vendors verify and confirm. Zero gateway fees.', icon: 'bank' },
  { label: 'Online Payments',       desc: 'Plug in Paystack or Stripe keys and accept card payments instantly.', icon: 'card' },
  { label: 'Delivery Zones',        desc: 'Define custom delivery fees per Nigerian state with free-delivery thresholds.', icon: 'truck' },
  { label: 'Customer Directory',    desc: 'Every customer who shops with you is logged, searchable, and shows order history.', icon: 'users' },
  { label: 'Mobile-Optimised',      desc: 'Vendor dashboard and storefront work beautifully on any phone or tablet.', icon: 'mobile' },
  { label: 'Admin Oversight',       desc: 'Platform-wide vendor approval, plan management, and store suspension.', icon: 'shield' },
  { label: 'Multi-Tenancy',         desc: 'Hundreds of independent stores — each isolated and independently configured.', icon: 'grid' },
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
  images:    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="2" y="2" width="20" height="20" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
  slideshow: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>,
  heart:     <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>,
  truck:     <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>,
  mobile:    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>,
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div className="bg-[#F5F5F5] flex flex-col overflow-x-hidden">
      <SiteHeader />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="relative bg-[#080808] overflow-hidden min-h-[92vh] flex items-center">
        <Image
          src=""
          alt=""
          fill
          className="object-cover opacity-30 grayscale"
          priority
        />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: 'linear-gradient(to right,#fff 1px,transparent 1px),linear-gradient(to bottom,#fff 1px,transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/20" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-16 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-24 items-center">
          {/* Left */}
          <div style={{ animation: 'heroIn 0.8s cubic-bezier(0.22,1,0.36,1) both' }}>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/50 mb-5 sm:mb-6">
              Multi-Vendor Commerce Platform
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-[64px] font-bold tracking-tighter text-white leading-none mb-6 sm:mb-8">
              Launch your<br />
              <span className="text-white/35">store.</span><br />
              Sell anything.<br />
              <span className="text-white/35">Get paid.</span>
            </h1>
            <p className="text-sm text-white/50 max-w-md mb-8 sm:mb-10 leading-relaxed">
              Kuxtoma gives every vendor a fully branded digital storefront — product management,
              order processing, bank transfer verification, and online payment support, all in one place.
            </p>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
              <Link href="/vendor/register" className="w-full sm:w-auto text-center bg-white text-black px-6 sm:px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-white/90 transition-colors">
                Open a Store — Free
              </Link>
              <a href="#how-it-works" className="w-full sm:w-auto text-center border border-white/20 text-white px-6 sm:px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:border-white/50 transition-colors">
                See How It Works
              </a>
            </div>
            <div className="flex items-center gap-6 sm:gap-8 mt-10 sm:mt-12 border-t border-white/10 pt-6 sm:pt-8 flex-wrap">
              {[['0%', 'Commission'], ['< 24h', 'Approval time'], ['2 min', 'To set up']].map(([val, label]) => (
                <div key={label}>
                  <p className="text-xl sm:text-2xl font-bold tracking-tighter text-white">{val}</p>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: dashboard mockup */}
          <div style={{ animation: 'heroIn 0.9s 0.2s cubic-bezier(0.22,1,0.36,1) both' }}>
            <DashboardMockup />
          </div>
        </div>

        <div className="absolute bottom-6 left-1/2 -translate-x-1/2">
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
                  <div className="w-9 h-9 border border-[#E5E5E5] flex items-center justify-center mb-5 text-[#0A0A0A] group-hover:border-black group-hover:bg-black group-hover:text-white transition-all duration-200">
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
                    <div className="w-9 h-9 bg-black flex items-center justify-center mb-5">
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
      <section id="pricing" className="bg-white border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Pricing</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">Simple, transparent plans.</h2>
          </FadeUp>
          <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[#E5E5E5]">
            {[
              { name: 'Starter', price: 'Free', period: 'forever', highlight: false, features: ['1 storefront', 'Up to 20 products', 'Bank transfer payments', 'Order management', 'Customer directory'], cta: 'Get Started', href: '/vendor/register' },
              { name: 'Growth', price: '₦9,900', period: '/ month', highlight: true, features: ['Unlimited products', 'Online payments (Paystack / Stripe)', 'Priority vendor approval', 'Custom domain support', 'Analytics dashboard'], cta: 'Coming Soon', href: null },
              { name: 'Enterprise', price: 'Custom', period: 'contact us', highlight: false, features: ['Multiple storefronts', 'Dedicated account manager', 'Custom integrations', 'SLA & uptime guarantee', 'White-label option'], cta: 'Contact Us', href: '/contact' },
            ].map((plan, i) => (
              <StaggerItem key={plan.name} index={i}>
                <div className={`px-6 sm:px-8 py-8 sm:py-10 flex flex-col h-full ${plan.highlight ? 'bg-black text-white' : 'bg-white'}`}>
                  {plan.highlight && <span className="text-[9px] font-bold uppercase tracking-widest text-black bg-white px-3 py-1 mb-6 w-fit">Most Popular</span>}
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
                {[['Open a Store', '/vendor/register'], ['Vendor Login', '/vendor'], ['Admin Panel', '/admin']].map(([l, h]) => (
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
          <div className="border-t border-white/10 pt-6 sm:pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <p className="text-[11px] text-white/30">© 2025 Kuxtoma. All rights reserved.</p>
            <p className="text-[11px] text-white/30">Built for African commerce.</p>
          </div>
        </div>
      </footer>

      <style>{`
        @keyframes heroIn {
          from { opacity: 0; transform: translateY(24px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
