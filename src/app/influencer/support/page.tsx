'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getPlatformPaymentConfig } from '../../../lib/firestore';
import Link from 'next/link';

const FAQS = [
  {
    q: 'When will my commission be confirmed?',
    a: 'Commissions are held for a short period to allow for potential refunds. Once the hold period elapses with no refund, the commission is automatically confirmed and becomes eligible for payout.',
  },
  {
    q: 'How do I request a payout?',
    a: 'Make sure your bank details are saved in Settings, then click "Request Payout" on your Dashboard when you have a confirmed balance. Admin will process it within 3–5 business days.',
  },
  {
    q: 'What counts as a valid referral?',
    a: 'A referral is counted when a vendor registers on Kuxtoma using your unique referral code or link and subscribes to a paid plan (Starter, Pro, or Enterprise).',
  },
  {
    q: 'Can I change my referral code?',
    a: 'Referral codes are generated automatically when you register and cannot be changed. If there is an issue with yours, please contact support.',
  },
  {
    q: 'Why is a commission showing as "voided"?',
    a: 'A commission is voided if the referred vendor was refunded or the subscription was cancelled during the hold period. Voided commissions are not paid out.',
  },
  {
    q: 'How do I update my bank account for payouts?',
    a: 'Go to Settings → Payout Bank Details and enter your bank name, account number, and account name, then save.',
  },
];

export default function InfluencerSupportPage() {
  const { profile } = useAuth();
  const [whatsapp, setWhatsapp] = useState('');
  const [openFaq, setOpenFaq]   = useState<number | null>(null);

  useEffect(() => {
    getPlatformPaymentConfig().then((c) => setWhatsapp(c?.supportWhatsapp ?? ''));
  }, []);

  const waMessage = encodeURIComponent(
    `Hi, I need support with my Kuxtoma influencer account. My name is ${profile?.displayName ?? ''}.`
  );

  return (
    <div className="space-y-6 w-full max-w-lg">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Partner Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Support</h2>
      </div>

      {/* ── Contact options ── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Get in Touch</p>
          <p className="text-[11px] text-[#737373] mt-0.5">Our team is available Monday – Friday, 9 AM – 6 PM WAT.</p>
        </div>
        <div className="divide-y divide-[#E5E5E5]">

          {/* WhatsApp */}
          {whatsapp ? (
            <a
              href={`https://wa.me/${whatsapp}?text=${waMessage}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 px-5 py-4 hover:bg-[#F9F9F9] transition-colors group"
            >
              <div className="w-10 h-10 bg-[#25D366] flex items-center justify-center flex-shrink-0">
                <svg viewBox="0 0 24 24" fill="white" width="20" height="20">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[#0A0A0A]">Chat on WhatsApp</p>
                <p className="text-[11px] text-[#737373]">Fastest way to reach us — usually responds within minutes</p>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#AAAAAA" strokeWidth="2" className="flex-shrink-0 group-hover:stroke-[#0A0A0A] transition-colors">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </a>
          ) : (
            <div className="flex items-center gap-4 px-5 py-4 opacity-40">
              <div className="w-10 h-10 bg-[#E5E5E5] flex items-center justify-center flex-shrink-0">
                <svg viewBox="0 0 24 24" fill="#AAAAAA" width="18" height="18">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold text-[#737373]">WhatsApp</p>
                <p className="text-[11px] text-[#AAAAAA]">Not configured yet</p>
              </div>
            </div>
          )}

          {/* Email */}
          <a
            href="mailto:support@kuxtoma.com"
            className="flex items-center gap-4 px-5 py-4 hover:bg-[#F9F9F9] transition-colors group"
          >
            <div className="w-10 h-10 bg-[#0A0A0A] flex items-center justify-center flex-shrink-0">
              <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" width="18" height="18">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                <polyline points="22,6 12,13 2,6"/>
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#0A0A0A]">Email Support</p>
              <p className="text-[11px] text-[#737373]">support@kuxtoma.com — we respond within 24 hours</p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#AAAAAA" strokeWidth="2" className="flex-shrink-0 group-hover:stroke-[#0A0A0A] transition-colors">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </a>
        </div>
      </div>

      {/* ── Quick links ── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Quick Links</p>
        </div>
        <div className="divide-y divide-[#E5E5E5]">
          {[
            { href: '/influencer',             label: 'Dashboard',          desc: 'View earnings and share your link' },
            { href: '/influencer/commissions', label: 'Commission History', desc: 'See all your referral commissions' },
            { href: '/influencer/settings',    label: 'Settings',           desc: 'Update bank details for payout' },
            { href: '/influencer/profile',     label: 'Profile',            desc: 'Edit your name and phone number' },
          ].map(({ href, label, desc }) => (
            <Link key={href} href={href} className="flex items-center justify-between px-5 py-3.5 hover:bg-[#F9F9F9] transition-colors group">
              <div>
                <p className="text-sm font-bold text-[#0A0A0A]">{label}</p>
                <p className="text-[10px] text-[#737373]">{desc}</p>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#AAAAAA" strokeWidth="2" className="flex-shrink-0 group-hover:stroke-[#0A0A0A] transition-colors">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </Link>
          ))}
        </div>
      </div>

      {/* ── FAQs ── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Frequently Asked Questions</p>
        </div>
        <div className="divide-y divide-[#E5E5E5]">
          {FAQS.map(({ q, a }, i) => (
            <div key={i}>
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-[#F9F9F9] transition-colors"
              >
                <p className="text-sm font-bold text-[#0A0A0A] pr-4">{q}</p>
                <svg
                  width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#AAAAAA" strokeWidth="2"
                  className={`flex-shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`}
                >
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </button>
              {openFaq === i && (
                <div className="px-5 pb-4">
                  <p className="text-sm text-[#737373] leading-relaxed">{a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
