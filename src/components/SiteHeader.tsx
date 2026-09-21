'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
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

// `lightBg` is kept so existing callers still compile. The bar is now the same on every page.
export default function SiteHeader({ variant = 'vendor' }: { lightBg?: boolean; variant?: 'vendor' | 'partner' }) {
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

  return (
    <header className="sticky top-0 z-50 border-b border-hairline bg-page">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-[var(--gutter)]">
        <Link href="/" onClick={() => setOpen(false)} className="flex-shrink-0" aria-label="Kuxtoma home">
          <ThemedLogo kind="icon" priority wrapperClassName="inline-flex sm:hidden" className="h-8 w-8 object-contain" />
          <ThemedLogo priority wrapperClassName="hidden sm:inline-flex" className="h-7 w-auto object-contain" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {NAV.map(({ label, href }) => (
            <a key={label} href={href} className="link-draw py-1 text-[0.9375rem] text-muted transition-colors hover:text-ink">
              {label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          {isPartner ? (
            <>
              <Link href="/influencer/register" className="link-draw whitespace-nowrap px-2 py-1 text-[0.9375rem] text-muted transition-colors hover:text-ink">Become a Partner</Link>
              <Link href="/influencer" className="btn ui-round btn-primary btn-sm whitespace-nowrap">Partner Login</Link>
            </>
          ) : (
            <>
              <Link href="/vendor/register" className="link-draw whitespace-nowrap px-2 py-1 text-[0.9375rem] text-muted transition-colors hover:text-ink">Sell on Kuxtoma</Link>
              <Link href="/vendor" className="btn ui-round btn-primary btn-sm whitespace-nowrap">Vendor Login</Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <ThemeToggle />
          <Link href={isPartner ? '/influencer' : '/vendor'} className="btn ui-round btn-primary btn-sm">Login</Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-nav"
            className="flex h-11 w-11 flex-col items-center justify-center gap-[5px] rounded-full"
          >
            <span className={`block h-[1.5px] w-[22px] origin-center bg-ink transition-all duration-200 ${open ? 'translate-y-[6.5px] rotate-45' : ''}`} />
            <span className={`block h-[1.5px] w-[22px] bg-ink transition-all duration-200 ${open ? 'opacity-0' : ''}`} />
            <span className={`block h-[1.5px] w-[22px] origin-center bg-ink transition-all duration-200 ${open ? '-translate-y-[6.5px] -rotate-45' : ''}`} />
          </button>
        </div>
      </div>

      <div
        id="mobile-nav"
        ref={menuRef}
        hidden={!open}
        className="border-t border-hairline bg-page lg:hidden"
      >
        <nav aria-label="Mobile" className="mx-auto max-w-[1280px] px-[var(--gutter)] pb-6 pt-2">
          {NAV.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className="flex min-h-[3rem] items-center justify-between border-b border-hairline text-base text-ink last:border-b-0"
            >
              {label}
              <span aria-hidden="true" className="text-muted">→</span>
            </a>
          ))}
          <Link
            href={isPartner ? '/influencer/register' : '/vendor/register'}
            onClick={() => setOpen(false)}
            className="btn ui-round btn-primary btn-lg mt-5 w-full"
          >
            {isPartner ? 'Become a Partner' : 'Open a Store for Free'}
          </Link>
        </nav>
      </div>
    </header>
  );
}
