'use client';

import Image from 'next/image';
import Link from 'next/link';
import ThemeToggle from '../ThemeToggle';
import Icon from './Icon';
import { display } from './font';
import './home.css';

interface JoinShellProps {
  children: React.ReactNode;
  headline: string;
  sub?: string;
  trust?: string;
  side?: 'vendor' | 'partner' | 'admin';
}

const PHOTOS: [string, string, string][] = [
  ['/hero-background5.jpg', '48% 50%', 'New order'],
  ['/hero-background2.jpg', '62% 30%', 'Payment confirmed'],
  ['/hero-background3.jpg', '44% 30%', 'Ready for pickup'],
];

/** Frame for the public sign-up and sign-in pages: the form, beside a picture panel that is hidden on phones. */
export default function JoinShell({ children, headline, sub, trust, side = 'vendor' }: JoinShellProps) {
  return (
    <div className={`kx ui-round k-join ${display.variable}`}>
      <header className="k-join-head">
        <Link href="/" aria-label="Kuxtoma home" className="k-logo"><Image src="/logo-white.png" alt="Kuxtoma" width={256} height={56} priority /></Link>
        <ThemeToggle tone="light" />
      </header>
      <aside>
        <div>
          <p className="k-join-say">{headline}</p>
          {sub && <p className="k-lede">{sub}</p>}
        </div>
        {side === 'admin' ? (
          <Image src="/icon-white.png" alt="" width={220} height={220} />
        ) : side === 'partner' ? (
          <div className="k-join-earn" aria-hidden="true">
            <b>30%</b>
            <span className="k-note">A vendor used your link</span>
            <span className="k-note k-note-lilac">Commission confirmed</span>
          </div>
        ) : (
          <div className="k-join-hand" aria-hidden="true">
            {PHOTOS.map(([src, at, note], i) => (
              <span key={src} style={{ '--d': i - 1 } as React.CSSProperties}>
                <Image src={src} alt="" fill sizes="240px" style={{ objectPosition: at }} />
                <i className={`k-note ${i === 1 ? 'k-note-purple' : ''}`}>{note}</i>
              </span>
            ))}
          </div>
        )}
        {trust && <p className="k-join-trust"><Icon name="check" size={18} width={2.2} />{trust}</p>}
      </aside>
      <main className="k-form">{children}</main>
    </div>
  );
}
