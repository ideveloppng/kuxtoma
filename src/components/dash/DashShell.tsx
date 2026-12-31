'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import ThemeToggle from '../ThemeToggle';
import Icon from '../home/Icon';
import { display } from '../home/font';
import { IconArrowLeft, IconLogOut, IconSidebar } from '../vendor/icons';
import PageFinder, { type FinderPage } from './PageFinder';
import useSlidingRows from './useSlidingRows';
import './dash.css';

export interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  /** Also mark this item as current on every page below this path. */
  under?: string;
  /** Number waiting for attention. */
  count?: number;
}
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

interface DashShellProps {
  /** vendor-shell, admin-shell or influencer-shell (see globals.css). */
  area: string;
  home: string;
  name: string;
  portal: string;
  picture?: string;
  /** Show the Kuxtoma logo instead of a name. */
  logo?: boolean;
  groups: NavGroup[];
  email?: string;
  onSignOut: () => void;
  signingOut: boolean;
  /** Extra control beside the theme switch, such as the notification bell. */
  extra?: React.ReactNode;
  /** Phones: a tab bar replaces the Menu button. */
  tabBar?: React.ReactNode;
  /** Phones: show a back arrow to this page. */
  back?: string;
  /** Pages that are not in the menu but can be found by name. */
  morePages?: FinderPage[];
  children: React.ReactNode;
}

const PINNED = 'kuxtoma-menu-open';

/** Frame shared by the vendor, partner and admin dashboards. */
export default function DashShell({ area, home, name, portal, picture, logo = false, groups, email, onSignOut, signingOut, extra, tabBar, back, morePages = [], children }: DashShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    try { setPinned(localStorage.getItem(PINNED) === '1'); } catch { /* storage blocked */ }
  }, []);

  function togglePinned() {
    const next = !pinned;
    setPinned(next);
    try { localStorage.setItem(PINNED, next ? '1' : '0'); } catch { /* storage blocked */ }
  }

  const mainRef = useRef<HTMLElement>(null);
  useSlidingRows(mainRef, pathname);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const brand = (
    <Link href={home} className="kd-brand">
      {logo ? (
        <Image src="/logo-white.png" alt="Kuxtoma" width={256} height={56} priority />
      ) : (
        <span className="kd-face">{picture ? <Image src={picture} alt="" fill sizes="44px" /> : name.slice(0, 2).toUpperCase()}</span>
      )}
      <span className="kd-who">{!logo && <b>{name}</b>}<small>{portal}</small></span>
    </Link>
  );

  const menu = groups.map((group, i) => (
    <div key={group.label ?? i} className="kd-group">
      {group.label && <p><span>{group.label}</span></p>}
      {group.items.map((item) => {
        const current = pathname === item.href || (item.under !== undefined && pathname.startsWith(item.under));
        return (
          <Link key={item.href} href={item.href} aria-current={current ? 'page' : undefined} onClick={() => setOpen(false)}>
            {item.icon}
            <span>{item.label}</span>
            {!!item.count && <b aria-label={`${item.count} waiting`}>{item.count}</b>}
          </Link>
        );
      })}
    </div>
  ));

  const signOut = (
    <button type="button" onClick={onSignOut} disabled={signingOut} className="kd-out">
      <IconLogOut size={19} />
      <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
    </button>
  );

  return (
    <div className={`${area} staff-ui kd ${display.variable}`}>
      <aside className={`kd-side ${pinned ? 'is-pinned' : ''}`}>
        <div className="kd-panel">
          {brand}
          <nav aria-label="Dashboard">{menu}</nav>
          <div className="kd-foot">
            <button type="button" onClick={togglePinned} aria-pressed={pinned} className="kd-out kd-pin">
              <IconSidebar size={19} />
              <span>{pinned ? 'Fold the menu' : 'Keep menu open'}</span>
            </button>
            {signOut}
            {email && (
              <p title={email}>
                <i>{email.slice(0, 1).toUpperCase()}</i>
                <span><b>{logo ? 'Signed in' : name}</b><small>{email}</small></span>
              </p>
            )}
          </div>
        </div>
      </aside>

      <div className="kd-body">
        <header className="kd-bar">
          {back && <Link href={back} aria-label="Back" className="kd-back"><IconArrowLeft size={20} /></Link>}
          {brand}
          <div className="kd-bar-end">
            <ThemeToggle tone="light" />
            {extra}
            {!tabBar && !back && (
              <button type="button" className="kd-menu" aria-expanded={open} aria-controls="kd-sheet" onClick={() => setOpen((v) => !v)}>
                {open ? 'Close' : 'Menu'} <Icon name={open ? 'close' : 'menu'} size={18} />
              </button>
            )}
          </div>
          {open && (
            <div id="kd-sheet" className="kd-sheet">
              <nav aria-label="Phone menu">{menu}</nav>
              {signOut}
            </div>
          )}
        </header>
        <main ref={mainRef} className={tabBar ? 'has-tabs' : ''}>
          <div className="kd-page">
            <div className="kd-top">
              <p suppressHydrationWarning>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
              <PageFinder pages={[...groups.flatMap((g) => g.items), ...morePages]} />
              <ThemeToggle />
              {extra}
            </div>
            {children}
          </div>
        </main>
        {tabBar}
      </div>
    </div>
  );
}
