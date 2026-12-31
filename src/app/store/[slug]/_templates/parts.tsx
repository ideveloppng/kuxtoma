'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { DiscountCode, Product, Store } from '../../../../lib/types';
import { formatCurrency } from '../../../../lib/firestore';
import { useStore } from '../layout';
import type { HomeSection, Storefront } from './useStorefront';
import ProductCard from '../ProductCard';

/* Pieces every shop template shares. The look comes from the template class on the shop frame (store.css). */

export function Arrow({ size = 14 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

const TONES: Record<string, string> = {
  red: 'bg-red-600 text-white', green: 'bg-green-700 text-white', amber: 'bg-amber-500 text-black', blue: 'bg-blue-600 text-white', black: 'bg-[#0A0A0A] text-white',
};

export function Announcement({ store }: { store: Store }) {
  if (!store.announcementText) return null;
  return <p className={`kt-announce ${TONES[store.announcementColor ?? 'black'] ?? TONES.black}`}>{store.announcementText}</p>;
}

/** Whole naira amounts read better without the .00 */
export const money = (n: number) => formatCurrency(n).replace(/\.00$/, '');

export function Price({ product, className = '' }: { product: Product; className?: string }) {
  if (product.salePrice === undefined) return <p className={`kt-price tnum ${className}`}>{money(product.price)}</p>;
  return (
    <p className={`kt-price tnum ${className}`}>
      <span className="kt-now">{money(product.salePrice)}</span> <s>{money(product.price)}</s>
    </p>
  );
}

export function Banners({ store }: { store: Store }) {
  const all = store.promoBanners ?? [];
  if (!all.length) return null;
  const wide = all.filter((b) => b.shape === 'rectangular');
  const square = all.filter((b) => b.shape === 'square');
  const show = (b: (typeof all)[number], cls: string) => {
    const img = <Image src={b.url} alt="" fill className="object-cover" sizes={cls === 'wide' ? '100vw' : '(max-width: 640px) 50vw, 33vw'} />;
    return b.link ? <a key={b.id} href={b.link} aria-label="Open this offer" className={cls}>{img}</a> : <div key={b.id} className={cls}>{img}</div>;
  };
  return (
    <div className="kt-wrap kt-banners">
      {wide.map((b) => show(b, 'wide'))}
      {square.length > 0 && <div className="kt-squares" data-n={Math.min(square.length, 3)}>{square.map((b) => show(b, 'square'))}</div>}
    </div>
  );
}

const worth = (c: DiscountCode) => (c.type === 'percentage' ? `${c.value}% off` : `₦${c.value.toLocaleString('en-NG')} off`)
  + (c.minOrderAmount ? ` orders above ₦${c.minOrderAmount.toLocaleString('en-NG')}` : '');

/** Discount codes: a strip on the page, and a pop-up once per visit. */
export function PromoCodes({ codes, slug }: { codes: DiscountCode[]; slug: string }) {
  const { preview } = useStore();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!codes.length || preview) return;
    const key = `promo_shown_${slug}`;
    if (sessionStorage.getItem(key)) return;
    const t = setTimeout(() => { setOpen(true); sessionStorage.setItem(key, '1'); }, 1500);
    return () => clearTimeout(t);
  }, [codes, slug, preview]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!codes.length) return null;

  const copy = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };
  const row = (c: DiscountCode) => (
    <li key={c.id}>
      <span><b>{c.code}</b> {worth(c)}</span>
      <button type="button" onClick={() => copy(c.code)}>{copied === c.code ? 'Copied' : 'Copy'}</button>
    </li>
  );

  return (
    <>
      <div className="kt-wrap"><div className="kt-codes"><p>Use a code at checkout</p><ul>{codes.map(row)}</ul></div></div>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div role="dialog" aria-modal="true" aria-label="Discount codes" className="kt-pop">
            <h2>Save on your order</h2>
            <p>Copy a code and paste it at checkout.</p>
            <ul>{codes.map(row)}</ul>
            <button type="button" className="kt-btn" onClick={() => setOpen(false)}>Start shopping</button>
          </div>
        </div>
      )}
    </>
  );
}

/** What the shop offers, from the vendor's own settings. */
export function Facts({ store }: { store: Store }) {
  const facts = [
    store.freeDeliveryAbove ? `Free delivery above ${money(store.freeDeliveryAbove)}` : '',
    store.enableOnlinePayments ? 'Pay online' : '',
    store.enableBankTransfer ? 'Pay by bank transfer' : '',
    store.whatsappNumber ? 'Help on WhatsApp' : '',
  ].filter(Boolean);
  if (!facts.length) return null;
  return <ul className="kt-wrap kt-facts">{facts.map((f) => <li key={f}>{f}</li>)}</ul>;
}

export function SectionHead({ title, href }: { title: string; href: string }) {
  return (
    <div className="kt-head">
      <h2>{title}</h2>
      <Link href={href} aria-label={`View all, ${title}`}>View all <Arrow /></Link>
    </div>
  );
}

/** One row of products. `rail` slides sideways; otherwise it is a grid. */
/** On phones a section is a short grid; `slide` makes it one row to swipe. `lead` gives the first product a large photo. */
export function ProductSection({ section, shop, slide, lead }: { section: HomeSection; shop: Storefront; slide?: boolean; lead?: boolean }) {
  return (
    <section className="kt-wrap kt-section">
      <SectionHead title={section.title} href={section.href} />
      <div className={`kt-grid ${lead && section.items.length > 4 ? 'kt-lead' : `kt-row ${slide ? 'kt-slides' : ''}`}`} data-n={section.items.length}>
        {section.items.map((p) => <ProductCard key={p.id} product={p} onAdd={() => shop.add(p)} href={`/${shop.slug}/product/${p.id}`} />)}
      </div>
    </section>
  );
}

const SOCIAL: { key: 'instagram' | 'tiktok' | 'facebook' | 'twitter' | 'youtube'; label: string; d: string; line?: boolean }[] = [
  { key: 'instagram', label: 'Instagram', line: true, d: 'M7 2h10a5 5 0 015 5v10a5 5 0 01-5 5H7a5 5 0 01-5-5V7a5 5 0 015-5zM12 8a4 4 0 100 8 4 4 0 000-8zM17.5 6.5h.01' },
  { key: 'tiktok', label: 'TikTok', d: 'M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.3 6.3 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.78a4.85 4.85 0 01-1.01-.09z' },
  { key: 'facebook', label: 'Facebook', d: 'M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z' },
  { key: 'twitter', label: 'X', d: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z' },
  { key: 'youtube', label: 'YouTube', d: 'M22.54 6.42a2.78 2.78 0 00-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 00-1.95 1.96A29 29 0 001 12a29 29 0 00.46 5.58A2.78 2.78 0 003.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 001.95-1.95A29 29 0 0023 12a29 29 0 00-.46-5.58zM9.75 15.02V8.98L15.5 12l-5.75 3.02z' },
];

const FOOT_LINKS: Record<string, [string, string][]> = {
  storefront: [['/shop', 'All products'], ['/track', 'Track an order']],
  restaurant: [['', 'The menu'], ['/track', 'Track an order']],
  salon: [['/services', 'All services'], ['/account', 'My bookings']],
  fashion: [['/styles', 'All styles'], ['/custom-request', 'Ask for a custom piece'], ['/account', 'My orders']],
};

export function StoreFooter({ store, slug }: { store: Store; slug: string }) {
  const links = store.socialLinks ?? {};
  return (
    <footer className="kt-foot">
      <div className="kt-wrap">
        <div className="kt-foot-top">
          <div>
            <p className="kt-foot-name">{store.name}</p>
            {store.description && <p>{store.description}</p>}
            <div className="kt-social">
              {SOCIAL.filter((s) => links[s.key]).map((s) => (
                <a key={s.key} href={links[s.key]} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill={s.line ? 'none' : 'currentColor'} stroke={s.line ? 'currentColor' : 'none'} strokeWidth="1.6" strokeLinecap="round"><path d={s.d} /></svg>
                </a>
              ))}
            </div>
          </div>
          <div>
            <h2>{store.storeType === 'restaurant' ? 'Order' : store.storeType === 'salon' ? 'Book' : 'Shop'}</h2>
            {FOOT_LINKS[store.storeType ?? 'storefront'].map(([path, label]) => <Link key={path} href={`/${slug}${path}`}>{label}</Link>)}
          </div>
          {(store.contactEmail || store.contactPhone || store.address) && (
            <div>
              <h2>Contact</h2>
              {store.contactPhone && <a href={`tel:${store.contactPhone.replace(/[^\d+]/g, '')}`}>{store.contactPhone}</a>}
              {store.contactEmail && <a href={`mailto:${store.contactEmail}`}>{store.contactEmail}</a>}
              {store.address && <p>{store.address}</p>}
            </div>
          )}
        </div>
        <p className="kt-foot-end"><a href="https://kuxtoma.com" target="_blank" rel="noopener noreferrer">Powered by Kuxtoma</a></p>
      </div>
    </footer>
  );
}
