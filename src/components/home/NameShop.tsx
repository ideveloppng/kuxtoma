'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Icon from './Icon';

/** Type a name, pick a kind of business and see the shop. Nothing is saved or checked here. */
const KINDS = [
  { id: 'store', label: 'Online store', name: 'Nest and Co', title: 'New in this week.', button: 'Shop now', photo: '/hero-background2.jpg', at: '70% 30%', goods: [['basket', 'Woven basket', '₦12,000'], ['jar', 'Glass jar', '₦5,500'], ['bag', 'Market bag', '₦8,000']] },
  { id: 'food', label: 'Restaurant', name: 'Morning Cup', title: 'Open now. What will it be?', button: 'See the menu', photo: '/hero-background3.jpg', at: '45% 35%', goods: [['mug', 'Flat white', '₦3,500'], ['bread', 'Butter toast', '₦2,000'], ['bowl', 'Pepper soup', '₦6,500']] },
  { id: 'fashion', label: 'Fashion designer', name: 'Studio Ada', title: 'Sewn to your size.', button: 'Choose a style', art: 'dress', goods: [['dress', 'Wrap dress', '₦42,500'], ['dress', 'Shift dress', '₦36,000'], ['scissors', 'Custom order', 'Ask']] },
  { id: 'salon', label: 'Salon or spa', name: 'Crown Salon', title: 'Your chair is waiting.', button: 'Book a time', art: 'scissors', goods: [['clock', 'Wash and style', '₦15,000'], ['clock', 'Braids', '₦35,000'], ['clock', 'Manicure', '₦8,000']] },
];

const toSlug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export default function NameShop() {
  const [name, setName] = useState('');
  const [kind, setKind] = useState(0);
  const k = KINDS[kind];
  const shown = name.trim() || k.name;

  return (
    <section className="k-section k-name">
      <div className="k-wrap k-name-grid">
        <div data-reveal>
          <h2 className="k-h2">What is your shop called?</h2>
          <p className="k-lede">Type the name and see it as a store.</p>
          <label htmlFor="k-shop-name" className="k-label">Shop name</label>
          <input id="k-shop-name" className="k-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={26} placeholder={k.name} autoComplete="off" />
          <fieldset className="k-kinds">
            <legend className="k-label">What do you sell?</legend>
            {KINDS.map((x, i) => (
              <label key={x.id} className={i === kind ? 'is-on' : ''}>
                <input type="radio" name="k-kind" checked={i === kind} onChange={() => setKind(i)} />{x.label}
              </label>
            ))}
          </fieldset>
          <Link href="/vendor/register" className="k-btn k-btn-purple">Open this shop for free <Icon name="arrow" size={18} /></Link>
        </div>
        <div className="k-window" data-reveal aria-live="polite">
          <p className="k-window-bar"><i /><i /><i /><span>kuxtoma.com/<b>{toSlug(shown) || 'your-shop'}</b></span></p>
          <div className={`k-front ${k.art ? 'is-art' : ''}`}>
            {k.photo && <Image key={k.photo} src={k.photo} alt="" fill sizes="(min-width: 64rem) 640px, 92vw" style={{ objectPosition: k.at }} />}
            {k.art && <span className="k-front-art"><Icon name={k.art} size={300} width={0.6} /></span>}
            <p className="k-front-name"><b>{shown}</b><Icon name="bag" size={22} /></p>
            <p className="k-front-title">{k.title}</p>
            <span className="k-front-button">{k.button}</span>
          </div>
          <ul className="k-goods">
            {k.goods.map(([icon, what, price]) => <li key={what}><span><Icon name={icon} size={44} width={1.1} /></span><b>{what}</b><small>{price}</small></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}
