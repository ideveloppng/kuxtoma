'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Icon from './Icon';

/** Sample stores, dealt as a hand of cards. The hand turns by one every few seconds. */
interface Card {
  store: string; title: string; button: string; note: string; tone: string;
  photo?: string; at?: string; art?: string; look?: string;
  goods: [string, string, string][];
}

const CARDS: Card[] = [
  { store: 'Kiln House', title: 'Made by hand, one at a time.', button: 'Shop bowls', note: 'New order: ₦18,500', tone: 'white', photo: '/hero-background.jpg', at: '24% 50%', goods: [['bowl', 'Serving bowl', '₦18,500'], ['mug', 'Tall mug', '₦7,000']] },
  { store: 'Studio Ada', title: 'Sewn to your size.', button: 'Choose a style', note: 'Measurements saved', tone: 'lilac', art: 'dress', look: 'purple', goods: [['dress', 'Wrap dress', '₦42,500'], ['scissors', 'Custom order', 'Ask']] },
  { store: 'Morning Cup', title: 'Hot coffee, ready when you are.', button: 'Order now', note: 'Pickup at 8:30', tone: 'purple', photo: '/hero-background3.jpg', at: '42% 50%', goods: [['mug', 'Flat white', '₦3,500'], ['bread', 'Butter toast', '₦2,000']] },
  { store: 'Nest and Co', title: 'Small things for a warm home.', button: 'Shop new in', note: 'Paid by transfer', tone: 'white', photo: '/hero-background2.jpg', at: '66% 50%', goods: [['basket', 'Woven basket', '₦12,000'], ['jar', 'Glass jar', '₦5,500']] },
  { store: 'Crown Salon', title: 'Your chair is waiting.', button: 'Book a time', note: 'Booked for Friday, 2 pm', tone: 'ash', art: 'scissors', look: 'lilac', goods: [['clock', 'Wash and style', '₦15,000'], ['clock', 'Knotless braids', '₦35,000']] },
  { store: 'Fresh Pantry', title: 'Pickles, spices and fresh greens.', button: 'Fill a basket', note: '3 left in stock', tone: 'lilac', photo: '/hero-background5.jpg', at: '48% 50%', goods: [['jar', 'Mango pickle', '₦4,500'], ['basket', 'Veg basket', '₦9,000']] },
];

const HALF = 2;

export default function Fan() {
  const [turn, setTurn] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [held, setHeld] = useState(false);
  const count = CARDS.length;

  useEffect(() => {
    if (stopped || held || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => { if (!document.hidden) setTurn((t) => (t + 1) % count); }, 3800);
    return () => window.clearInterval(timer);
  }, [stopped, held, count]);

  return (
    <div className="k-fan" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>
      <ul className="k-fan-cards" aria-label="Examples of stores">
        {CARDS.map((c, i) => {
          const d = ((i - turn + HALF + count * 2) % count) - HALF;
          return (
            <li key={c.store} className={`k-fan-card ${Math.abs(d) > HALF ? 'is-out' : ''}`} style={{ '--d': d, '--a': Math.abs(d) } as React.CSSProperties} aria-hidden={Math.abs(d) > HALF}>
              <div className={`k-shop ${c.look ? `is-${c.look}` : ''}`}>
                <p className="k-shop-bar"><b>{c.store}</b><Icon name="bag" size={18} /></p>
                <div className="k-shop-top">
                  {c.photo && <Image src={c.photo} alt="" fill sizes="(min-width: 64rem) 300px, 60vw" priority={i < 3} style={{ objectPosition: c.at }} />}
                  {c.art && <span className="k-shop-art"><Icon name={c.art} size={120} width={0.7} /></span>}
                  <p className="k-shop-title">{c.title}</p>
                  <span className="k-shop-button">{c.button}</span>
                </div>
                <ul className="k-shop-goods">
                  {c.goods.map(([icon, name, price]) => (
                    <li key={name}><span><Icon name={icon} size={26} width={1.3} /></span><b>{name}</b><small>{price}</small></li>
                  ))}
                </ul>
              </div>
              <span className={`k-note k-note-${c.tone} k-fan-note ${i % 2 ? 'is-left' : ''}`}>{c.note}</span>
            </li>
          );
        })}
      </ul>
      <p className="k-fan-foot">
        <button type="button" onClick={() => setStopped((v) => !v)} aria-label={stopped ? 'Play the movement' : 'Pause the movement'}><Icon name={stopped ? 'play' : 'pause'} size={18} /></button>
        Sample stores
      </p>
    </div>
  );
}
