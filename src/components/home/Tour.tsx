'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Icon from './Icon';

/** The parts of a store, one at a time. Every picture is drawn here and marked as a sample. */
const PARTS = [
  { id: 'Storefront', title: 'A shop with your name on it.', text: 'Your own link, logo, banner and catalogue. Share it anywhere you already sell.', points: ['Your logo and banner', 'A link like kuxtoma.com/yourshop', 'Your own domain on Premium'] },
  { id: 'Orders', title: 'Every order in one list.', text: 'Orders come in as they happen. Move each one along until it is delivered.', points: ['New orders show at once', 'A clear status on each order', 'Customers can track their order'] },
  { id: 'Payments', title: 'Know who paid.', text: 'Customers pay by transfer and upload the receipt. You check it and confirm. Prefer cards? Add Paystack or Stripe.', points: ['No gateway fee on bank transfer', 'Receipts kept with the order', 'Card payments on Growth and up'] },
  { id: 'Products', title: 'Stock that counts itself.', text: 'Add photos, prices and stock. Edit anything from your phone.', points: ['Photos and prices', 'Stock tracking', 'Up to 20 products free, no limit on Growth'] },
  { id: 'Customers', title: 'Remember every buyer.', text: 'Everyone who shops with you is saved and easy to find. Only you can see them.', points: ['A searchable list', 'Added when they shop with you', 'Never shared with other vendors'] },
];

function Receipt() {
  const [paid, setPaid] = useState(false);
  return (
    <div className="k-receipt">
      <p className="k-receipt-top"><b>Transfer receipt</b><small>Sample</small></p>
      <p className="k-receipt-sum">₦42,500</p>
      <dl><div><dt>From</dt><dd>Amina B.</dd></div><div><dt>For</dt><dd>Wrap dress, size 12</dd></div><div><dt>Order</dt><dd>#1048</dd></div></dl>
      <button type="button" onClick={() => setPaid((v) => !v)} aria-pressed={paid} className={paid ? 'is-paid' : ''}>
        {paid ? <><Icon name="check" size={20} width={2.4} /> Paid</> : 'Confirm payment'}
      </button>
      <span className={`k-note k-note-purple k-receipt-note ${paid ? 'is-on' : ''}`} aria-hidden={!paid}>The order moves to Paid</span>
    </div>
  );
}

function Picture({ part }: { part: number }) {
  if (part === 0) return (
    <div className="k-phone">
      <div className="k-phone-photo"><Image src="/hero-background.jpg" alt="" fill sizes="340px" style={{ objectPosition: '22% 50%' }} /><p><b>Kiln House</b><Icon name="bag" size={20} /></p><strong>Made by hand, one at a time.</strong></div>
      <ul className="k-goods">{[['bowl', 'Serving bowl', '₦18,500'], ['mug', 'Tall mug', '₦7,000']].map(([i, n, p]) => <li key={n}><span><Icon name={i} size={40} width={1.2} /></span><b>{n}</b><small>{p}</small></li>)}</ul>
    </div>
  );
  if (part === 2) return <Receipt />;
  const rows: [string, string, string, string][] =
    part === 1 ? [['dress', 'Amina B.', '₦42,500', 'Paid'], ['basket', 'Kola S.', '₦24,000', 'Processing'], ['jar', 'Grace O.', '₦22,000', 'Ready'], ['bag', 'Tunde A.', '₦38,000', 'Delivered']]
    : part === 3 ? [['bowl', 'Serving bowl', '₦18,500', '24 left'], ['mug', 'Tall mug', '₦7,000', '3 left'], ['jar', 'Glass jar', '₦5,500', '41 left'], ['basket', 'Woven basket', '₦12,000', 'Sold out']]
    : [['AB', 'Amina B.', '6 orders', '₦214,000'], ['KS', 'Kola S.', '3 orders', '₦72,000'], ['GO', 'Grace O.', '2 orders', '₦44,000'], ['TA', 'Tunde A.', '1 order', '₦38,000']];
  return (
    <div className="k-list">
      <p className="k-receipt-top"><b>{PARTS[part].id}</b><small>Sample</small></p>
      <ul>
        {rows.map(([pic, a, b, c]) => (
          <li key={a}>
            <span className="k-board-pic">{pic.length === 2 ? pic : <Icon name={pic} size={24} width={1.4} />}</span>
            <span className="k-board-who"><b>{a}</b><small>{b}</small></span>
            <span className={`k-state is-${c.toLowerCase().replace(/[^a-z]+/g, '')}`}>{c}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Tour() {
  const [on, setOn] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const part = PARTS[on];

  function onKey(e: React.KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (on + step + PARTS.length) % PARTS.length;
    setOn(next);
    tabs.current[next]?.focus();
  }

  return (
    <section id="features" className="k-section k-soft">
      <div className="k-wrap">
        <div className="k-split" data-reveal>
          <h2 className="k-h2">Everything a vendor needs. Nothing they don&apos;t.</h2>
          <p className="k-lede">Choose a part to see it.</p>
        </div>
        <div className="k-tabs" role="tablist" aria-label="Parts of a store" onKeyDown={onKey}>
          {PARTS.map((p, i) => (
            <button key={p.id} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`k-tab-${i}`} aria-selected={i === on} aria-controls="k-part" tabIndex={i === on ? 0 : -1} onClick={() => setOn(i)}>{p.id}</button>
          ))}
        </div>
        {/* The reveal sits on a wrapper: motion.ts adds a class by hand, and React would wipe it when this one changes. */}
        <div data-reveal>
        <div id="k-part" role="tabpanel" aria-labelledby={`k-tab-${on}`} className={`k-part is-${on}`}>
          <div className="k-part-text" key={`t${on}`}>
            <h3 className="k-h3">{part.title}</h3>
            <p>{part.text}</p>
            <ul>{part.points.map((x) => <li key={x}><Icon name="check" size={18} width={2.2} />{x}</li>)}</ul>
          </div>
          <div className="k-part-picture" key={`p${on}`}><Picture part={on} /></div>
        </div>
        </div>
      </div>
    </section>
  );
}
