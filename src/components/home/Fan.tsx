'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { formatNaira } from '../../lib/billingPeriods';
import type { HomeStore } from '../../lib/homeStoresPick';
import Icon from './Icon';

/** Real stores, dealt as a hand of cards. The hand turns by one every few seconds. `start` is the store in the middle. */
const TONES = ['white', 'lilac', 'purple', 'ash'];
const LOOKS = ['', 'is-lilac', '', 'is-purple'];

export default function Fan({ stores, start }: { stores: HomeStore[]; start: number }) {
  const [turn, setTurn] = useState(start);
  const [stopped, setStopped] = useState(false);
  const [held, setHeld] = useState(false);
  const count = stores.length;
  const half = Math.min(2, Math.floor((count - 1) / 2)); // cards shown on each side of the middle one
  const moves = count > half * 2 + 1;

  useEffect(() => {
    if (!moves || stopped || held || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => { if (!document.hidden) setTurn((t) => (t + 1) % count); }, 3800);
    return () => window.clearInterval(timer);
  }, [moves, stopped, held, count]);

  if (!count) return null;

  return (
    <div className="k-fan" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <ul className="k-fan-cards" aria-label="Stores on Kuxtoma">
        {stores.map((s, i) => {
          const d = ((i - turn + half + count * 2) % count) - half;
          const out = d > half;
          const [main, ...rest] = s.items;
          const goods = rest.length > 1 ? rest : s.items; // two small pictures under the large one
          return (
            <li key={s.slug} className={`k-fan-card ${out ? 'is-out' : ''}`} style={{ '--d': d, '--a': Math.abs(d) } as React.CSSProperties} aria-hidden={out}>
              <Link href={`/${s.slug}`} className={`k-shop ${LOOKS[i % 4]}`} tabIndex={out ? -1 : 0} aria-label={`Visit ${s.name}`}>
                <span className="k-shop-bar">
                  {s.logo && <Image src={s.logo} alt="" width={64} height={64} />}
                  <b>{s.name}</b><Icon name="bag" size={18} />
                </span>
                <span className="k-shop-top">
                  <Image src={main.image} alt="" fill sizes="(min-width: 64rem) 300px, 60vw" priority={!out} />
                  <span className="k-shop-button">Visit store</span>
                </span>
                <span className="k-shop-goods">
                  {goods.slice(0, 2).map((g) => (
                    <span key={g.name}>
                      <i><Image src={g.image} alt="" fill sizes="140px" /></i>
                      <b>{g.name}</b><small>{formatNaira(g.price)}</small>
                    </span>
                  ))}
                </span>
              </Link>
              <span className={`k-note k-note-${TONES[i % 4]} k-fan-note ${i % 2 ? 'is-left' : ''}`} aria-hidden="true">
                {s.count > 4 ? `${s.count} products` : `From ${formatNaira(s.from)}`}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="k-fan-foot">
        {moves && <button type="button" onClick={() => setStopped((v) => !v)} aria-label={stopped ? 'Play the movement' : 'Pause the movement'}><Icon name={stopped ? 'play' : 'pause'} size={18} /></button>}
        Real stores, open now on Kuxtoma
      </p>
    </div>
  );
}
