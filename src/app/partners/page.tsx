'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import SiteHeader from '../../components/SiteHeader';
import { FadeUp, StaggerGrid, StaggerItem } from '../../components/landing/ScrollReveal';

const STEPS = [
  {
    n: '01',
    title: 'Sign up free',
    desc: 'Create your partner account in under a minute. No approval required and no monthly fee — you get a unique referral code immediately.',
  },
  {
    n: '02',
    title: 'Share your link',
    desc: 'Send your personalised referral link to vendors in your network. Share it on social media, WhatsApp, or in direct conversations.',
  },
  {
    n: '03',
    title: 'Track commissions',
    desc: 'Your partner dashboard shows every referred vendor, each commission amount, and its current payout status in real time.',
  },
  {
    n: '04',
    title: 'Get paid',
    desc: 'Once your commissions clear the hold period, they are confirmed. Payouts are processed directly to your Nigerian bank account.',
  },
];

const TIERS = [
  {
    label: 'Bronze',
    threshold: 'Starting tier',
    range: 'Lifetime paid earnings below ₦10,000',
    fg: 'text-orange-700',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    perks: ['Access to partner dashboard', 'Unique referral code & link', 'Real-time commission tracking', 'Email payout notifications'],
  },
  {
    label: 'Silver',
    threshold: '₦10,000 earned',
    range: '₦10,000 – ₦49,999 lifetime paid',
    fg: 'text-blue-700',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    perks: ['Everything in Bronze', 'Priority payout processing', 'Monthly earnings summary email', 'Partner badge on dashboard'],
  },
  {
    label: 'Gold',
    threshold: '₦50,000 earned',
    range: '₦50,000 – ₦199,999 lifetime paid',
    fg: 'text-amber-600',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    perks: ['Everything in Silver', 'Dedicated support channel', 'Early access to new platform features', 'Co-marketing opportunities'],
  },
  {
    label: 'Platinum',
    threshold: '₦200,000 earned',
    range: '₦200,000+ lifetime paid',
    fg: 'text-violet-700',
    bg: 'bg-violet-50',
    border: 'border-violet-200',
    perks: ['Everything in Gold', 'VIP payout priority', 'Direct line to platform team', 'Featured partner spotlight'],
  },
];

const BENEFITS = [
  {
    title: 'No earnings cap',
    desc: 'Refer as many vendors as you like. Your commission is uncapped — the more you refer, the more you earn.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
      </svg>
    ),
  },
  {
    title: 'Zero cost to join',
    desc: 'Signing up as a partner is completely free. There are no monthly fees, setup costs, or minimum referral requirements.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/>
        <line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/>
        <line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/>
      </svg>
    ),
  },
  {
    title: 'Real-time tracking',
    desc: 'Every referral, commission, and payout is visible in your partner dashboard, updated in real time — no guessing.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
      </svg>
    ),
  },
  {
    title: 'Bank transfer payouts',
    desc: 'Commissions are paid directly to your Nigerian bank account. No wallets, no third-party apps — straight to your account.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>
      </svg>
    ),
  },
  {
    title: 'Tier rewards',
    desc: 'As your earnings grow, you unlock higher tiers — Bronze, Silver, Gold, and Platinum — each with additional perks.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      </svg>
    ),
  },
  {
    title: 'Share anywhere',
    desc: 'Your referral link works on WhatsApp, Twitter, Instagram, TikTok, and every other platform. Share it wherever your audience is.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
      </svg>
    ),
  },
];

const FAQS = [
  {
    q: 'How much commission do I earn per referral?',
    a: 'You earn a commission on the plan revenue paid by each vendor you refer. The current commission rate is 30% of the plan value. Commission rates may be updated periodically — always check your dashboard for the current rate.',
  },
  {
    q: 'When are commissions paid out?',
    a: 'Commissions enter a 14-day hold period after the referred vendor\'s payment is confirmed. Once the hold period clears with no refund or chargeback, the commission is confirmed and becomes eligible for payout. Payouts are processed by the admin team and sent directly to your registered bank account.',
  },
  {
    q: 'Do I need to be a Nigerian resident to join?',
    a: 'The programme is currently open to all partners, but payouts are processed via Nigerian bank transfer (NGN). If you do not have a Nigerian bank account, contact us to discuss alternative arrangements.',
  },
  {
    q: 'How do I know if a vendor used my referral link?',
    a: 'Your referral code is embedded in your unique link. When a vendor registers using your link, the referral is attributed to you automatically and appears in your commission dashboard within minutes.',
  },
  {
    q: 'What happens if the vendor I referred cancels their subscription?',
    a: 'If a vendor cancels or is refunded during the hold period, the associated commission is voided. Commissions that have already cleared the hold period and been confirmed are not affected by subsequent cancellations.',
  },
  {
    q: 'Is there a limit to how many vendors I can refer?',
    a: 'No. There is no cap on the number of vendors you can refer or the total commissions you can earn. The more vendors you bring to the platform, the more you earn.',
  },
  {
    q: 'Can I refer vendors who already have a Kuxtoma account?',
    a: 'Commissions are only paid on new vendor registrations that use your referral link or code at the point of sign-up. Existing vendors who sign up independently before you share your link cannot be retroactively attributed to you.',
  },
  {
    q: 'What do I need to provide to receive a payout?',
    a: 'You must have your bank name, account number, and account name saved in the Settings section of your partner dashboard. Payouts cannot be processed without valid bank details.',
  },
];

export default function PartnersPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div className="bg-[#F5F5F5] flex flex-col overflow-x-hidden">
      <SiteHeader />

      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="relative bg-[#080808] overflow-hidden min-h-[80vh] flex items-center">
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage: 'linear-gradient(to right,#fff 1px,transparent 1px),linear-gradient(to bottom,#fff 1px,transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/40" />

        <div className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
          <div style={{ animation: 'heroIn 0.8s cubic-bezier(0.22,1,0.36,1) both' }} className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40 mb-5">
              Kuxtoma Partner Programme
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-[62px] font-bold tracking-tighter text-white leading-none mb-6">
              Refer vendors.<br />
              <span className="text-white/35">Earn commissions.</span><br />
              No cap.
            </h1>
            <p className="text-sm text-white/50 max-w-lg mb-8 leading-relaxed">
              Join hundreds of creators, consultants, and networkers who earn recurring commissions by introducing vendors to Kuxtoma. Sign up in under a minute — free forever.
            </p>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <Link
                href="/influencer/register"
                className="w-full sm:w-auto text-center bg-white text-black px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-white/90 transition-colors"
              >
                Become a Partner — Free
              </Link>
              <Link
                href="/influencer"
                className="w-full sm:w-auto text-center border border-white/20 text-white px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:border-white/50 transition-colors"
              >
                Partner Login →
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="mt-12 sm:mt-16 border-t border-white/10 pt-8 flex flex-wrap gap-8 sm:gap-14">
            {[
              ['30%', 'Commission rate'],
              ['₦0', 'To join'],
              ['14 days', 'Payout hold period'],
              ['4 tiers', 'Reward levels'],
            ].map(([val, label]) => (
              <div key={label}>
                <p className="text-2xl font-bold tracking-tighter text-white">{val}</p>
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works ──────────────────────────────────────────────── */}
      <section className="bg-white border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">How It Works</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">
              Start earning in four steps.
            </h2>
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

      {/* ── Benefits ──────────────────────────────────────────────────── */}
      <section className="bg-[#F5F5F5] border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Why Join</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">
              Built for serious partners.
            </h2>
          </FadeUp>
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[#E5E5E5]">
            {BENEFITS.map((b, i) => (
              <StaggerItem key={b.title} index={i}>
                <div className="bg-white px-5 sm:px-6 py-7 sm:py-8 h-full group hover:bg-[#FAFAFA] transition-colors">
                  <div className="w-9 h-9 border border-[#E5E5E5] flex items-center justify-center mb-5 text-[#0A0A0A] group-hover:border-accent group-hover:bg-accent group-hover:text-white transition-all duration-200">
                    {b.icon}
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-2.5">{b.title}</p>
                  <p className="text-sm text-[#737373] leading-relaxed">{b.desc}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* ── Commission Tiers ──────────────────────────────────────────── */}
      <section className="bg-white border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Partner Tiers</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">
              The more you earn, the more you unlock.
            </h2>
            <p className="text-sm text-[#737373] mt-3 max-w-xl leading-relaxed">
              Tiers are calculated automatically based on your lifetime confirmed (paid) commissions. You progress through tiers as you earn — no applications required.
            </p>
          </FadeUp>
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E5E5]">
            {TIERS.map((tier, i) => (
              <StaggerItem key={tier.label} index={i}>
                <div className="bg-white px-5 sm:px-6 py-7 sm:py-8 h-full flex flex-col">
                  <span className={`inline-block px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest border w-fit mb-5 ${tier.bg} ${tier.fg} ${tier.border}`}>
                    {tier.label}
                  </span>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1">{tier.threshold}</p>
                  <p className="text-[11px] text-[#737373] mb-6 leading-relaxed">{tier.range}</p>
                  <ul className="space-y-2.5 flex-1">
                    {tier.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2">
                        <span className="text-[#737373] text-xs mt-0.5">—</span>
                        <span className="text-sm text-[#737373]">{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* ── Testimonial strip ─────────────────────────────────────────── */}
      <section className="bg-[#080808] border-b border-white/10 px-5 sm:px-8 lg:px-16 py-14 sm:py-16">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-px bg-white/10">
          {[
            {
              quote: 'I referred three vendors in my first month and earned more than I expected. The dashboard makes everything transparent.',
              author: 'Tunde A.',
              role: 'Content Creator, Lagos',
              initials: 'TA',
              color: 'from-emerald-400 to-teal-300',
            },
            {
              quote: 'As a business consultant, I was already advising clients on e-commerce. Kuxtoma\'s partner programme lets me earn from those introductions.',
              author: 'Ngozi E.',
              role: 'Business Consultant, Abuja',
              initials: 'NE',
              color: 'from-violet-400 to-indigo-300',
            },
            {
              quote: 'The referral link is easy to share on WhatsApp. Within a week I had two vendors signed up and my first commissions showing in the dashboard.',
              author: 'Seun O.',
              role: 'Digital Marketer, Port Harcourt',
              initials: 'SO',
              color: 'from-amber-400 to-orange-300',
            },
          ].map(({ quote, author, role, initials, color }) => (
            <div key={author} className="bg-accent px-7 py-8">
              <p className="text-sm text-white/60 italic leading-relaxed mb-6">&ldquo;{quote}&rdquo;</p>
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 bg-gradient-to-br ${color} flex items-center justify-center flex-shrink-0`}>
                  <span className="text-[10px] font-bold text-white">{initials}</span>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white">{author}</p>
                  <p className="text-[10px] text-white/40">{role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────────── */}
      <section className="bg-[#F5F5F5] border-b border-[#E5E5E5] px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="max-w-3xl mx-auto">
          <FadeUp className="mb-10 sm:mb-14">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">FAQ</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tighter text-[#0A0A0A]">
              Common questions.
            </h2>
          </FadeUp>
          <FadeUp delay={0.1}>
            <div className="border border-[#E5E5E5] bg-white">
              {FAQS.map((faq, i) => (
                <div key={i} className={i !== FAQS.length - 1 ? 'border-b border-[#E5E5E5]' : ''}>
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full text-left px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors"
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
                        transition={{ duration: 0.25 }}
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

      {/* ── Final CTA ─────────────────────────────────────────────────── */}
      <section className="bg-[#080808] relative overflow-hidden px-5 sm:px-8 lg:px-16 py-20 sm:py-28">
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'linear-gradient(to right,#fff 1px,transparent 1px),linear-gradient(to bottom,#fff 1px,transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
        <div className="relative z-10 max-w-3xl mx-auto text-center">
          <FadeUp>
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-5">Start Earning Today</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tighter text-white leading-none mb-6">
              Your referral code is<br />waiting for you.
            </h2>
            <p className="text-sm text-white/50 max-w-md mx-auto mb-8 leading-relaxed">
              Sign up in under a minute. Free forever. Start sharing your link and earning commissions immediately.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/influencer/register"
                className="w-full sm:w-auto text-center bg-white text-black px-8 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-white/90 transition-colors"
              >
                Join the Programme — Free
              </Link>
              <Link
                href="/partners/agreement"
                className="w-full sm:w-auto text-center border border-white/20 text-white/60 px-8 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] hover:border-white/40 hover:text-white transition-colors"
              >
                Read the Agreement →
              </Link>
            </div>
          </FadeUp>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────────── */}
      <footer className="bg-black border-t border-white/10 px-5 sm:px-8 lg:px-16 py-10">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <Link href="/" className="text-[13px] font-bold tracking-tighter text-white">KUXTOMA</Link>
          <div className="flex flex-wrap items-center justify-center gap-6">
            {[
              ['Homepage', '/'],
              ['Partner Agreement', '/partners/agreement'],
              ['Register', '/influencer/register'],
              ['Partner Login', '/influencer'],
              ['Terms of Service', '/legal/terms'],
            ].map(([label, href]) => (
              <Link key={label} href={href} className="text-[10px] font-bold uppercase tracking-widest text-white/40 hover:text-white transition-colors">
                {label}
              </Link>
            ))}
          </div>
          <p className="text-[11px] text-white/30">© {new Date().getFullYear()} Kuxtoma</p>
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
