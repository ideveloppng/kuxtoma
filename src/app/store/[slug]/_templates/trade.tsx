'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getFashionStyles, getSalonAvailability, getSalonServices } from '../../../../lib/firestore';
import type { FashionStyle, SalonAvailability, SalonService, Store, StoreSection } from '../../../../lib/types';
import { useCategories, useStore } from '../layout';
import { money } from './parts';

/** A salon service or a made-to-order style, in one shape, so each template only has to arrange it. */
export interface Item {
  id: string;
  name: string;
  description?: string;
  imageUrls: string[];
  price: number;
  salePrice?: number;
  category: string;
  /** "45 min" or "Ready in 10 days" */
  time: string;
  featured: boolean;
  added: number;
  href: string;
  /** Straight to booking or ordering */
  act: string;
}
export interface Group { id: string; title: string; items: Item[] }

/** What the home page shows: the vendor's sections, or up to eight from each category. Each has a link to the rest. */
export const homeGroups = (t: Trade) => (t.sections.length ? t.sections : t.groups.map((g) => ({ ...g, items: g.items.slice(0, 8) })));

export const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
const mins = (n: number) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} hr${n % 60 ? ` ${n % 60} min` : ''}`);
const sale = (n?: number) => (n != null && n > 0 ? n : undefined);

export function serviceItem(s: SalonService, slug: string): Item {
  const pics = s.imageUrls?.length ? s.imageUrls : s.imageUrl ? [s.imageUrl] : [];
  return { id: s.id, name: s.name, description: s.description, imageUrls: pics.filter(Boolean), price: s.price, salePrice: sale(s.salePrice), category: s.category || '', time: mins(s.durationMinutes), featured: !!s.isFeatured, added: s.createdAt?.seconds ?? 0, href: `/${slug}/services/${s.id}`, act: `/${slug}/services/${s.id}/book` };
}
export function styleItem(s: FashionStyle, slug: string): Item {
  return { id: s.id, name: s.name, description: s.description, imageUrls: (s.imageUrls ?? []).filter(Boolean), price: s.basePrice, salePrice: sale(s.salePrice), category: s.category || '', time: `Ready in ${days(s.estimatedDays)}`, featured: !!s.isFeatured, added: s.createdAt?.seconds ?? 0, href: `/${slug}/styles/${s.id}`, act: `/${slug}/styles/${s.id}/order` };
}

/** The vendor's own homepage sections. Same rules as before the templates. */
function pick(items: Item[], s: StoreSection): Item[] {
  const newest = () => [...items].sort((a, b) => b.added - a.added);
  const some = {
    new_services: newest, new_styles: newest, new_arrivals: newest,
    featured_services: () => items, featured_styles: () => items.filter((i) => i.featured), featured: () => items.filter((i) => i.featured),
    on_sale_services: () => items.filter((i) => i.salePrice), on_sale_styles: () => items.filter((i) => i.salePrice),
    category_services: () => items.filter((i) => i.category === s.category), category_styles: () => items.filter((i) => i.category === s.category),
  }[s.type as string];
  return some ? some().slice(0, s.limit || 8) : [];
}

export interface Trade { store: Store; slug: string; items: Item[]; hero: Item[]; groups: Group[]; sections: Group[]; hours: Hours[]; deposit: number }

export function useTrade(kind: 'salon' | 'fashion'): Trade | null {
  const slug = useParams().slug as string;
  const { store } = useStore();
  const { setCategories } = useCategories();
  const [items, setItems] = useState<Item[] | null>(null);
  const [week, setWeek] = useState<SalonAvailability | null>(null);

  useEffect(() => { setCategories([]); }, [setCategories]);
  useEffect(() => {
    if (!store) return;
    // isActive may be missing on older records: that counts as active
    const load = kind === 'salon'
      ? getSalonServices(store.id).then((l) => l.filter((x) => x.isActive !== false).map((x) => serviceItem(x, slug)))
      : getFashionStyles(store.id).then((l) => l.filter((x) => x.isActive !== false).map((x) => styleItem(x, slug)));
    load.then(setItems).catch(() => setItems([]));
    if (kind === 'salon') getSalonAvailability(store.id).then(setWeek).catch(() => {});
  }, [store, kind, slug]);

  return useMemo(() => {
    if (!store || !items) return null;
    const names = Array.from(new Set(items.map((i) => i.category)));
    const other = kind === 'salon' ? 'Services' : 'Styles';
    return {
      store, slug, items,
      hero: items.filter((i) => i.imageUrls[0]).sort((a, b) => Number(b.featured) - Number(a.featured) || b.added - a.added).slice(0, 6),
      groups: names.map((n) => ({ id: n || 'other', title: n || (names.length > 1 ? 'More' : other), items: items.filter((i) => i.category === n) })),
      sections: (store.sections ?? []).map((s) => ({ id: s.id, title: s.title, items: pick(items, s) })).filter((s) => s.items.length > 0),
      hours: week ? salonHours(week) : [],
      deposit: week?.depositPercent ?? 0,
    };
  }, [store, items, week, slug, kind]);
}

/* ── Opening hours, with days that match joined up: "Mon to Sat, 9 am to 6 pm" ── */

export interface Hours { days: string; text: string }
export const clock = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 || h === 24 ? 'am' : 'pm'}`;
};
export function joinHours(week: { day: string; text: string }[]): Hours[] {
  const out: { from: string; to: string; text: string }[] = [];
  week.forEach(({ day, text }) => {
    const last = out[out.length - 1];
    if (last && last.text === text) last.to = day; else out.push({ from: day, to: day, text });
  });
  return out.map((o) => ({ days: o.from === o.to ? o.from : `${o.from} to ${o.to}`, text: o.text }));
}
function salonHours(a: SalonAvailability): Hours[] {
  const week = (['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const)
    .map((d) => ({ day: d[0].toUpperCase() + d.slice(1, 3), text: a[d]?.open ? `${clock(a[d].from)} to ${clock(a[d].to)}` : 'Closed' }));
  return week.every((d) => d.text === 'Closed') ? [] : joinHours(week);
}

/* ── Parts these templates share ── */

export function Cost({ item, from, className = '' }: { item: Pick<Item, 'price' | 'salePrice'>; from?: boolean; className?: string }) {
  return (
    <span className={`kt-price tnum ${className}`}>
      {from && 'From '}
      {item.salePrice ? <><span className="kt-now">{money(item.salePrice)}</span> <s>{money(item.price)}</s></> : money(item.price)}
    </span>
  );
}

/** Where to find the shop and when it is open. Shows only what the vendor has filled in. */
export function Visit({ store, hours, title = 'Visit us' }: { store: Store; hours: Hours[]; title?: string }) {
  if (!hours.length && !store.address && !store.contactPhone) return null;
  return (
    <section className="kt-visit">
      <div className="kt-wrap">
        <h2>{title}</h2>
        {hours.length > 0 && <dl>{hours.map((h) => <div key={h.days}><dt>{h.days}</dt><dd className="tnum">{h.text}</dd></div>)}</dl>}
        <address>
          {store.address && <span>{store.address}</span>}
          {store.contactPhone && <a href={`tel:${store.contactPhone.replace(/[^\d+]/g, '')}`}>{store.contactPhone}</a>}
          {store.whatsappNumber && <a href={`https://wa.me/${store.whatsappNumber.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>}
        </address>
      </div>
    </section>
  );
}

export function Steps({ title, steps }: { title: string; steps: [string, string][] }) {
  return (
    <section className="kt-wrap kt-steps">
      <h2>{title}</h2>
      <ol>{steps.map(([name, text]) => <li key={name}><h3>{name}</h3><p>{text}</p></li>)}</ol>
    </section>
  );
}

export function Waiting() {
  return <div className="kt-page" aria-busy="true"><div className="kt-wait-hero" /><div className="kt-wrap kt-section"><div className="kt-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="kt-wait" />)}</div></div></div>;
}
export function Nothing({ store, text }: { store: Store; text: string }) {
  return (
    <div className="kt-wrap kt-empty">
      <h1>{store.name}</h1><p>{text}</p>
      {store.contactEmail && <Link href={`mailto:${store.contactEmail}`} className="kt-btn mt-6">Contact us</Link>}
    </div>
  );
}
