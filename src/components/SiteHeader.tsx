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

export default function SiteHeader({ lightBg = false, variant = 'vendor' }: { lightBg?: boolean; variant?: 'vendor' | 'partner' }) {
  const [open, setOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [heroH, setHeroH] = useState(Infinity);

  useEffect(() => {
    setHeroH(window.innerHeight * 0.85);
    const update = () => setScrollY(window.scrollY);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  const atTop    = scrollY < 30;
  const pastHero = lightBg || scrollY > heroH;
  // atTop (dark hero) → transparent | scrolled on hero → glass | past hero / lightBg page → white
  const bar    = atTop && !lightBg ? 'bg-transparent' : pastHero ? 'bg-white shadow-md' : 'bg-white/10 backdrop-blur-xl shadow-xl shadow-black/30';
  const link   = pastHero ? 'text-[#737373] hover:text-[#0A0A0A]' : 'text-white/70 hover:text-white';
  const bar2   = pastHero ? 'bg-[#0A0A0A]' : 'bg-white';
  const ddBg   = pastHero ? 'bg-white border border-[#E5E5E5]' : 'bg-black/60 backdrop-blur-xl';
  const ddLink = pastHero ? 'text-[#737373] hover:text-[#0A0A0A] border-[#E5E5E5]' : 'text-white/60 hover:text-white border-white/10';
  return (
    <div className="fixed top-4 left-4 right-4 z-50">
      {/* Main bar */}
      <div className={`${bar} rounded-2xl h-14 flex items-center justify-between px-5 md:px-7 transition-all duration-300`}>
        {/* Logo */}
        <Link href="/" onClick={() => setOpen(false)} className="flex-shrink-0">
          {/* Mobile: icon mark only (/icon-mark.png avoids Next.js metadata route conflict with src/app/icon.png) */}
          <Image
            src={pastHero ? '/icon-mark.png' : '/icon-white.png'}
            alt="Kuxtoma"
            width={36}
            height={36}
            className="sm:hidden h-9 w-9 object-contain"
            priority
          />
          {/* Desktop: full wordmark */}
          <Image
            src={pastHero ? '/logo.png' : '/logo-white.png'}
            alt="Kuxtoma"
            width={110}
            height={30}
            className="hidden sm:block h-7 w-auto object-contain"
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
          {variant === 'partner' ? (
            <>
              <Link
                href="/influencer/register"
                className={`text-[10px] font-bold uppercase tracking-[0.2em] transition-colors duration-300 whitespace-nowrap ${link}`}
              >
                Become a Partner
              </Link>
              <Link
                href="/influencer"
                className="bg-accent text-white px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors whitespace-nowrap rounded-xl"
              >
                Partner Login
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/vendor/register"
                className={`text-[10px] font-bold uppercase tracking-[0.2em] transition-colors duration-300 whitespace-nowrap ${link}`}
              >
                Sell on Kuxtoma
              </Link>
              <Link
                href="/vendor"
                className="bg-accent text-white px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors whitespace-nowrap rounded-xl"
              >
                Vendor Login
              </Link>
            </>
          )}
        </div>

        {/* Mobile: login + hamburger */}
        <div className="flex items-center gap-3 md:hidden">
          <Link
            href={variant === 'partner' ? '/influencer' : '/vendor'}
            className="bg-accent text-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.15em] hover:bg-accent/80 transition-colors rounded-lg"
          >
            Login
          </Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="w-8 h-8 flex flex-col items-center justify-center gap-[5px]"
          >
            <span className={`block w-[22px] h-[1.5px] origin-center transition-all duration-200 ${bar2} ${open ? 'rotate-45 translate-y-[7px]' : ''}`} />
            <span className={`block w-[22px] h-[1.5px] transition-all duration-200 ${bar2} ${open ? 'opacity-0' : ''}`} />
            <span className={`block w-[22px] h-[1.5px] origin-center transition-all duration-200 ${bar2} ${open ? '-rotate-45 -translate-y-[7px]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      <div
        className={`mt-2 ${ddBg} rounded-2xl md:hidden overflow-hidden transition-all duration-200 origin-top ${
          open ? 'opacity-100 scale-y-100 pointer-events-auto' : 'opacity-0 scale-y-95 pointer-events-none'
        }`}
      >
        <nav className="px-5 pt-3 pb-5">
          {NAV.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className={`flex items-center justify-between py-3.5 text-[10px] font-bold uppercase tracking-[0.2em] border-b last:border-b-0 transition-colors ${ddLink}`}
            >
              {label}
              <span className="text-sm opacity-30">→</span>
            </a>
          ))}
          <Link
            href={variant === 'partner' ? '/influencer/register' : '/vendor/register'}
            onClick={() => setOpen(false)}
            className="mt-4 flex items-center justify-center w-full bg-accent text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors rounded-lg"
          >
            {variant === 'partner' ? 'Become a Partner' : 'Open a Store — Free'}
          </Link>
        </nav>
      </div>
    </div>
  );
}
