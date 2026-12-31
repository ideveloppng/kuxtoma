'use client';

import Image from 'next/image';
import Link from 'next/link';
import { HeartButton } from '../ProductCard';
import { Cost, type Item } from './trade';

/** Columns that leave no hole: the fewest empty places, and the first cards grow to take those. */
export function fit(n: number, columns = [3, 4, 5]) {
  const holes = (c: number) => (c - (n % c)) % c;
  // Three columns with one card left over cannot be filled evenly, so another width is used
  const cost = (c: number) => (c === 3 && holes(c) === 2 ? 9 : holes(c));
  const wide = n < 3 ? n : columns.reduce((best, c) => (cost(c) < cost(best) ? c : best));
  const mid = n < 3 || n === 4 ? Math.min(n, 2) : 3;
  return { 'data-n': n, 'data-h': holes(wide) || undefined, style: { '--wide': wide, '--mid': mid, '--first': 1 + holes(mid) } as React.CSSProperties };
}

const Hit = ({ item }: { item: Item }) => <Link href={item.href} className="hit" aria-label={item.name} />;
const Heart = ({ item }: { item: Item }) => (item.imageUrls[0] ? <HeartButton productId={item.id} /> : null);
function Pic({ item, sizes = '(max-width: 639px) 50vw, 33vw' }: { item: Item; sizes?: string }) {
  return <span className="shot">{item.imageUrls[0] ? <Image src={item.imageUrls[0]} alt="" fill className="object-cover" sizes={sizes} /> : <span className="blank" aria-hidden="true">{item.name}</span>}</span>;
}
type Set = { items: Item[] };

/** Parlour: a card with its own Book button. A list on phones. */
export const ParlourCards = ({ items }: Set) => (
  <div className="kt-set kp-cards" {...fit(items.length, [3, 4])}>
    {items.map((s) => (
      <article key={s.id}>
        <Hit item={s} />
        {s.imageUrls[0] && <Pic item={s} />}
        <div><h3>{s.name}</h3><p className="time">{s.time}</p><Cost item={s} /></div>
        <Link href={s.act} className="book" aria-label={`Book ${s.name}`}>Book</Link>
      </article>
    ))}
  </div>
);

/** Ritual: a price list. */
export const RitualRows = ({ items }: Set) => (
  <ul className="kr-rows" data-pics={items.some((s) => s.imageUrls[0]) || undefined}>
    {items.map((s) => (
      <li key={s.id}>
        <Link href={s.href}>
          <span className="shot">{s.imageUrls[0] && <Image src={s.imageUrls[0]} alt="" fill className="object-cover" sizes="80px" />}</span>
          <span className="name">{s.name}</span><Cost item={s} />
          <span className="desc">{s.description}</span><span className="time tnum">{s.time}</span>
        </Link>
      </li>
    ))}
  </ul>
);

/** Gloss: the words sit on the photo. */
export const GlossGrid = ({ items }: Set) => (
  <div className="kt-set kg-grid" {...fit(items.length)}>
    {items.map((s) => (
      <article key={s.id} className={s.imageUrls[0] ? 'pic' : ''}>
        <Hit item={s} />
        {s.imageUrls[0] && <Image src={s.imageUrls[0]} alt="" fill className="object-cover" sizes="(max-width: 767px) 50vw, 25vw" />}
        <span className="cap"><b>{s.name}</b><span><Cost item={s} /><span className="time tnum">{s.time}</span></span></span>
        <Heart item={s} />
      </article>
    ))}
  </div>
);

/** Atelier: name, price and how long it takes to make. */
export const AtelierCards = ({ items }: Set) => (
  <div className="kt-set ka-list" {...fit(items.length)}>
    {items.map((s) => (
      <article key={s.id}><Hit item={s} /><Pic item={s} /><span className="tab"><b>{s.name}</b><span><Cost item={s} from /><span className="tnum">{s.time}</span></span></span><Heart item={s} /></article>
    ))}
  </div>
);

/** Runway: every look has its number. */
export const RunwayLooks = ({ items, from = 0 }: Set & { from?: number }) => (
  <div className="kt-set kw-looks" {...fit(items.length)}>
    {items.map((s, i) => (
      <article key={s.id}><Hit item={s} /><Pic item={s} /><span className="look-of"><span className="tnum">{String(from + i + 1).padStart(2, '0')}</span><span>{s.name}<Cost item={s} from /></span></span><Heart item={s} /></article>
    ))}
  </div>
);

/** Folio: photo, name, price. */
export const FolioCards = ({ items }: Set) => (
  <div className="kt-set kf-cards" {...fit(items.length)}>
    {items.map((s) => <article key={s.id}><Hit item={s} /><Pic item={s} /><span className="credit"><b>{s.name}</b><Cost item={s} from /></span><Heart item={s} /></article>)}
  </div>
);

export const CARDS: Record<string, (p: Set) => React.ReactNode> = { parlour: ParlourCards, ritual: RitualRows, gloss: GlossGrid, atelier: AtelierCards, runway: RunwayLooks, folio: FolioCards };
