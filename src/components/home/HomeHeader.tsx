'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import ThemeToggle from '../ThemeToggle';
import Icon from './Icon';

const NAV = [
  ['Features', '#features'],
  ['How it works', '#how-it-works'],
  ['Pricing', '#pricing'],
  ['Partners', '/partners'],
  ['Questions', '#faq'],
  ['Contact', '/contact'],
];

export default function HomeHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="k-head">
      <div className="k-wrap k-head-row">
        <Link href="/" aria-label="Kuxtoma home" className="k-logo" onClick={() => setOpen(false)}>
          <Image src="/logo-white.png" alt="Kuxtoma" width={256} height={56} priority />
        </Link>
        <nav aria-label="Main" className="k-nav">
          {NAV.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
        </nav>
        <div className="k-head-end">
          <ThemeToggle tone="light" />
          <Link href="/vendor" className="k-login">Log in</Link>
          <Link href="/vendor/register" className="k-btn k-btn-purple k-btn-small k-head-cta">Open a store</Link>
          <button type="button" className="k-menu" aria-expanded={open} aria-controls="k-menu" onClick={() => setOpen((v) => !v)}>
            {open ? 'Close' : 'Menu'} <Icon name={open ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
      <div id="k-menu" className="k-sheet" hidden={!open}>
        <nav aria-label="Phone menu" className="k-wrap">
          {NAV.map(([label, href]) => <a key={label} href={href} onClick={() => setOpen(false)}>{label}</a>)}
          <div className="k-sheet-end">
            <Link href="/vendor/register" className="k-btn k-btn-purple">Open a store for free</Link>
            <Link href="/vendor" className="k-btn k-btn-line">Vendor login</Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
