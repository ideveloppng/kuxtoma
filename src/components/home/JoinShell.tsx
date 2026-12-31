'use client';

import Image from 'next/image';
import Link from 'next/link';
import ThemeToggle from '../ThemeToggle';
import Icon from './Icon';
import { display } from './font';
import './home.css';

type Side = 'vendor' | 'partner' | 'admin';

interface JoinShellProps {
  children: React.ReactNode;
  headline: string;
  sub?: string;
  trust?: string;
  side?: Side;
}

/**
 * The picture panel is a mosaic of the shapes in the Kuxtoma mark. Each tile is
 * "shape colour icon": shape is the rounded corner (br, tr, bl, tl), o for a circle
 * or big for a double-size circle; colour is 1 to 4, set per side in home.css.
 */
const MOSAIC: Record<Side, string[]> = {
  vendor: [
    'br 1 bag', 'br 2', 'o 3 dress', 'tr 1',
    'o 4', 'tr 3 mug', 'bl 1', 'br 2 scissors',
    'tl 2 bowl', 'o 1', 'br 4', 'o 3',
    'br 3', 'tr 2', 'o 1 basket', 'bl 4',
  ],
  partner: [
    'big 1', 'br 2', 'o 3 link',
    'o 4 coin', 'tr 1',
    'br 3', 'o 2 users', 'bl 4', 'br 1',
    'o 1', 'tr 4', 'br 3', 'o 2',
  ],
  admin: [
    'o 1 store', 'br 2', 'tr 3', 'br 1 card',
    'br 3', 'o 4 mail', 'br 2 users', 'o 3',
    'tr 2', 'tl 1', 'o 3 chart', 'tr 4',
    'o 4', 'br 1', 'tr 2', 'o 1',
  ],
};

/** Frame for the public sign-up and sign-in pages: the form, beside a colour panel that is hidden on phones. */
export default function JoinShell({ children, headline, sub, trust, side = 'vendor' }: JoinShellProps) {
  return (
    <div className={`kx ui-round k-join k-join-${side} ${display.variable}`}>
      <header className="k-join-head">
        <Link href="/" aria-label="Kuxtoma home" className="k-logo">
          <Image src={side === 'partner' ? '/logo.png' : '/logo-white.png'} alt="Kuxtoma" width={256} height={56} priority />
        </Link>
        <ThemeToggle />
      </header>
      <aside>
        <div>
          <p className="k-join-say">{headline}</p>
          {sub && <p className="k-lede">{sub}</p>}
          {trust && <p className="k-join-trust"><Icon name="check" size={20} width={2.2} />{trust}</p>}
        </div>
        <div className="k-tiles" aria-hidden="true">
          {MOSAIC[side].map((tile, i) => {
            const [shape, colour, icon] = tile.split(' ');
            return (
              <span key={i} className={`is-${shape} is-c${colour}`}>
                {shape === 'big' ? <b>30%</b> : icon && <Icon name={icon} size={24} width={1.4} />}
              </span>
            );
          })}
        </div>
      </aside>
      <main className="k-form">{children}</main>
    </div>
  );
}
