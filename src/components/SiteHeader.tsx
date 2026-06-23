'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';

const NAV = [
  { label: 'Features',     href: '/#features' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Pricing',      href: '/#pricing' },
  { label: 'Partners',     href: '/partners' },
  { label: 'FAQ',          href: '/#faq' },
  { label: 'Contact',      href: '/contact' },
];

export default function SiteHeader({ heroMode = false }: { heroMode?: boolean }) {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(heroMode);

  useEffect(() => {
    if (!heroMode) return;
    const check = () => setDark(window.scrollY < window.innerHeight - 64);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, [heroMode]);

  const hdr   = dark ? 'bg-[#080808] border-white/10'  : 'bg-white border-[#E5E5E5]';
  const logo  = dark ? 'text-white'                     : 'text-[#0A0A0A]';
  const link  = dark ? 'text-white/55 hover:text-white' : 'text-[#737373] hover:text-[#0A0A0A]';
  const bar   = dark ? 'bg-white'                       : 'bg-[#0A0A0A]';
  const ddBg  = dark ? 'bg-[#0A0A0A] border-white/10'  : 'bg-white border-[#E5E5E5]';
  const ddNav = dark ? 'text-white/55 hover:text-white border-white/10' : 'text-[#737373] hover:text-[#0A0A0A] border-[#E5E5E5]';

  return (
    <header className={`h-16 ${hdr} border-b sticky top-0 z-50 transition-colors duration-300`}>
      <div className="h-full flex items-center justify-between px-5 md:px-8 lg:px-16">

        {/* Logo */}
        <Link href="/" onClick={() => setOpen(false)} className="flex-shrink-0">
          <Image
            src={dark ? '/logo-white.png' : '/logo.png'}
            alt="Kuxtoma"
            width={120}
            height={32}
            className="h-7 w-auto object-contain transition-opacity duration-300"
            priority
          />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-8">
          {NAV.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              className={`text-[10px] font-bold uppercase tracking-[0.15em] transition-colors duration-300 ${link}`}
            >
              {label}
            </a>
          ))}
        </nav>

        {/* Desktop CTAs */}
        <div className="hidden md:flex items-center gap-4">
          <Link
            href="/vendor/register"
            className={`text-[10px] font-bold uppercase tracking-[0.2em] transition-colors duration-300 whitespace-nowrap ${link}`}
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

        {/* Mobile: login + hamburger */}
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
            <span className={`block w-[22px] h-[1.5px] origin-center transition-all duration-200 ${bar} ${open ? 'rotate-45 translate-y-[7px]' : ''}`} />
            <span className={`block w-[22px] h-[1.5px] transition-all duration-200 ${bar} ${open ? 'opacity-0' : ''}`} />
            <span className={`block w-[22px] h-[1.5px] origin-center transition-all duration-200 ${bar} ${open ? '-rotate-45 -translate-y-[7px]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      <div
        className={`absolute top-16 left-0 right-0 ${ddBg} border-b md:hidden z-50 shadow-sm transition-all duration-200 origin-top ${
          open ? 'opacity-100 scale-y-100 pointer-events-auto' : 'opacity-0 scale-y-95 pointer-events-none'
        }`}
      >
        <nav className="px-5 pt-3 pb-5">
          {NAV.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className={`flex items-center justify-between py-3.5 text-[10px] font-bold uppercase tracking-[0.2em] border-b last:border-b-0 transition-colors ${ddNav}`}
            >
              {label}
              <span className="text-sm opacity-30">→</span>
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
