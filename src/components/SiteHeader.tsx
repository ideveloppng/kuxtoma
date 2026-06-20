'use client';

import { useState } from 'react';
import Link from 'next/link';

const NAV = [
  { label: 'Features',     href: '/#features' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Pricing',      href: '/#pricing' },
  { label: 'Partners',     href: '/partners' },
  { label: 'FAQ',          href: '/#faq' },
  { label: 'Contact',      href: '/contact' },
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="h-16 bg-white border-b border-[#E5E5E5] sticky top-0 z-50">
      <div className="h-full flex items-center justify-between px-5 md:px-8 lg:px-16">

        {/* Logo */}
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="text-[13px] font-bold tracking-tighter text-[#0A0A0A] flex-shrink-0"
        >
          KUXTOMA
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-8">
          {NAV.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#737373] hover:text-[#0A0A0A] transition-colors"
            >
              {label}
            </a>
          ))}
        </nav>

        {/* Desktop CTAs */}
        <div className="hidden md:flex items-center gap-4">
          <Link
            href="/vendor/register"
            className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#737373] hover:text-[#0A0A0A] transition-colors whitespace-nowrap"
          >
            Sell on Kuxtoma
          </Link>
          <Link
            href="/vendor"
            className="bg-accent text-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors whitespace-nowrap"
          >
            Vendor Login
          </Link>
        </div>

        {/* Mobile: login button + hamburger */}
        <div className="flex items-center gap-3 md:hidden">
          <Link
            href="/vendor"
            className="bg-accent text-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.15em] hover:bg-accent/80 transition-colors"
          >
            Login
          </Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="w-8 h-8 flex flex-col items-center justify-center gap-[5px]"
          >
            <span
              className={`block w-[22px] h-[1.5px] bg-[#0A0A0A] origin-center transition-transform duration-200 ${
                open ? 'rotate-45 translate-y-[7px]' : ''
              }`}
            />
            <span
              className={`block w-[22px] h-[1.5px] bg-[#0A0A0A] transition-opacity duration-150 ${
                open ? 'opacity-0' : ''
              }`}
            />
            <span
              className={`block w-[22px] h-[1.5px] bg-[#0A0A0A] origin-center transition-transform duration-200 ${
                open ? '-rotate-45 -translate-y-[7px]' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Mobile dropdown — pure CSS transition, no framer-motion */}
      <div
        className={`absolute top-16 left-0 right-0 bg-white border-b border-[#E5E5E5] md:hidden z-50 shadow-sm transition-all duration-200 origin-top ${
          open
            ? 'opacity-100 scale-y-100 pointer-events-auto'
            : 'opacity-0 scale-y-95 pointer-events-none'
        }`}
      >
        <nav className="px-5 pt-3 pb-5">
          {NAV.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between py-3.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#737373] border-b border-[#E5E5E5] last:border-b-0 hover:text-[#0A0A0A] transition-colors"
            >
              {label}
              <span className="text-[#CCCCCC] text-sm">→</span>
            </a>
          ))}
          <Link
            href="/vendor/register"
            onClick={() => setOpen(false)}
            className="mt-4 flex items-center justify-center w-full bg-accent text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors"
          >
            Open a Store — Free
          </Link>
        </nav>
      </div>
    </header>
  );
}
