'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import ThemedLogo from './ThemedLogo';
import ThemeToggle from './ThemeToggle';

const NAV = [
  { label: 'Features',     href: '/#features' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Pricing',      href: '/#pricing' },
  { label: 'Partners',     href: '/partners' },
  { label: 'FAQ',          href: '/#faq' },
  { label: 'Contact',      href: '/contact' },
];

interface SiteHeaderProps {
  /** Kept so existing callers still compile; no longer changes anything. */
  lightBg?: boolean;
  variant?: 'vendor' | 'partner';
  /**
   * The homepage's hero is a fixed dark panel regardless of light/dark theme (see HeroScene).
   * `dark` makes the header use that same fixed background and light foreground, in both
   * themes, so it reads as part of the hero rather than a mismatched bar sitting on top of it.
   */
  dark?: boolean;
}

// `lightBg` is kept so existing callers still compile. The bar is otherwise the same on every page.
export default function SiteHeader({ variant = 'vendor', dark = false }: SiteHeaderProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isPartner = variant === 'partner';

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const navLink = dark ? 'text-[#A0A0A8] hover:text-[#F3F3EF]' : 'text-muted hover:text-ink';
  const ctaVariant = dark ? 'btn-light' : 'btn-primary';
  const bar = dark ? 'bg-[#F3F3EF]' : 'bg-ink';
  const menuPanel = dark ? 'border-[#25272C] bg-deep' : 'border-hairline bg-page';
  const menuLink = dark ? 'border-[#25272C] text-[#F3F3EF]' : 'border-hairline text-ink';
  const menuArrow = dark ? 'text-[#A0A0A8]' : 'text-muted';

  return (
    <header className={`sticky top-0 z-50 border-b ${dark ? 'border-[#25272C] bg-deep' : 'border-hairline bg-page'}`}>
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-[var(--gutter)]">
        <Link href="/" onClick={() => setOpen(false)} className="flex-shrink-0" aria-label="Kuxtoma home">
          {dark ? (
            <>
              <Image src="/icon-white.png" alt="Kuxtoma" width={28} height={28} priority className="h-8 w-8 object-contain sm:hidden" />
              <Image src="/logo-white.png" alt="Kuxtoma" width={100} height={28} priority className="hidden h-7 w-auto object-contain sm:block" />
            </>
          ) : (
            <>
              <ThemedLogo kind="icon" priority wrapperClassName="inline-flex sm:hidden" className="h-8 w-8 object-contain" />
              <ThemedLogo priority wrapperClassName="hidden sm:inline-flex" className="h-7 w-auto object-contain" />
            </>
          )}
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {NAV.map(({ label, href }) => (
            <a key={label} href={href} className={`link-draw py-1 text-[0.9375rem] transition-colors ${navLink}`}>
              {label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle tone={dark ? 'light' : 'auto'} />
          {isPartner ? (
            <>
              <Link href="/influencer/register" className={`link-draw whitespace-nowrap px-2 py-1 text-[0.9375rem] transition-colors ${navLink}`}>Become a Partner</Link>
              <Link href="/influencer" className={`btn ui-round ${ctaVariant} btn-sm whitespace-nowrap`}>Partner Login</Link>
            </>
          ) : (
            <>
              <Link href="/vendor/register" className={`link-draw whitespace-nowrap px-2 py-1 text-[0.9375rem] transition-colors ${navLink}`}>Sell on Kuxtoma</Link>
              <Link href="/vendor" className={`btn ui-round ${ctaVariant} btn-sm whitespace-nowrap`}>Vendor Login</Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <ThemeToggle tone={dark ? 'light' : 'auto'} />
          <Link href={isPartner ? '/influencer' : '/vendor'} className={`btn ui-round ${ctaVariant} btn-sm`}>Login</Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-nav"
            className="flex h-11 w-11 flex-col items-center justify-center gap-[5px] rounded-full"
          >
            <span className={`block h-[1.5px] w-[22px] origin-center transition-all duration-200 ${bar} ${open ? 'translate-y-[6.5px] rotate-45' : ''}`} />
            <span className={`block h-[1.5px] w-[22px] transition-all duration-200 ${bar} ${open ? 'opacity-0' : ''}`} />
            <span className={`block h-[1.5px] w-[22px] origin-center transition-all duration-200 ${bar} ${open ? '-translate-y-[6.5px] -rotate-45' : ''}`} />
          </button>
        </div>
      </div>

      <div
        id="mobile-nav"
        ref={menuRef}
        hidden={!open}
        className={`border-t lg:hidden ${menuPanel}`}
      >
        <nav aria-label="Mobile" className="mx-auto max-w-[1280px] px-[var(--gutter)] pb-6 pt-2">
          {NAV.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className={`flex min-h-[3rem] items-center justify-between border-b text-base last:border-b-0 ${menuLink}`}
            >
              {label}
              <span aria-hidden="true" className={menuArrow}>→</span>
            </a>
          ))}
          <Link
            href={isPartner ? '/influencer/register' : '/vendor/register'}
            onClick={() => setOpen(false)}
            className={`btn ui-round ${ctaVariant} btn-lg mt-5 w-full`}
          >
            {isPartner ? 'Become a Partner' : 'Open a Store for Free'}
          </Link>
        </nav>
      </div>
    </header>
  );
}
