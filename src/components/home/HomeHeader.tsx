'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import ThemeToggle from '../ThemeToggle';
import Icon from './Icon';

const NAV = [
  ['Features', '/#features'],
  ['How it works', '/#how-it-works'],
  ['Pricing', '/#pricing'],
  ['Partners', '/partners'],
  ['Questions', '/#faq'],
  ['Contact', '/contact'],
];

/** `here` is the current page's link, `partner` points the buttons at the partner side. On the home page the section links stay on the page. */
export default function HomeHeader({ here = '/', partner = false }: { here?: string; partner?: boolean }) {
  const [open, setOpen] = useState(false);
  const nav = NAV.map(([label, href]) => ({ label, href: here === '/' ? href.replace('/#', '#') : href, current: href === here ? ('page' as const) : undefined }));
  const login = partner ? '/influencer' : '/vendor';
  const join = partner ? '/influencer/register' : '/vendor/register';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="k-head">
      <div className="k-head-row">
        <Link href="/" aria-label="Kuxtoma home" className="k-logo" onClick={() => setOpen(false)}>
          <Image src="/logo-white.png" alt="Kuxtoma" width={256} height={56} priority />
        </Link>
        <nav aria-label="Main" className="k-nav">
          {nav.map((n) => <a key={n.label} href={n.href} aria-current={n.current}>{n.label}</a>)}
        </nav>
        <div className="k-head-end">
          <ThemeToggle tone="light" />
          <Link href={login} className="k-login">{partner ? 'Partner login' : 'Log in'}</Link>
          <button type="button" className="k-menu" aria-expanded={open} aria-controls="k-menu" onClick={() => setOpen((v) => !v)}>
            {open ? 'Close' : 'Menu'} <Icon name={open ? 'close' : 'menu'} size={18} />
          </button>
        </div>
      </div>
      <div id="k-menu" className="k-sheet" hidden={!open}>
        <nav aria-label="Phone menu">
          {nav.map((n) => <a key={n.label} href={n.href} aria-current={n.current} onClick={() => setOpen(false)}>{n.label}</a>)}
          <div className="k-sheet-end">
            <Link href={join} className="k-btn k-btn-purple">{partner ? 'Become a partner' : 'Open a store for free'}</Link>
            <Link href={login} className="k-btn k-btn-line">{partner ? 'Partner login' : 'Vendor login'}</Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
