'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useStore } from '../layout';
import { CARDS, FolioCards } from './Cards';
import { Nothing, useTrade, Waiting, type Item } from './trade';
import { StoreFooter } from './parts';

const SORTS: [string, string, (a: Item, b: Item) => number][] = [
  ['newest', 'Newest', (a, b) => b.added - a.added],
  ['low', 'Price: low to high', (a, b) => (a.salePrice ?? a.price) - (b.salePrice ?? b.price)],
  ['high', 'Price: high to low', (a, b) => (b.salePrice ?? b.price) - (a.salePrice ?? a.price)],
  ['name', 'Name: A to Z', (a, b) => a.name.localeCompare(b.name)],
];
const SALE = '__sale__';

/** Every service of a salon, or every style of a fashion shop, in the cards of the chosen template. */
export default function Catalogue({ kind }: { kind: 'salon' | 'fashion' }) {
  const { template } = useStore();
  const t = useTrade(kind);
  const [find, setFind] = useState('');
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState('newest');
  const list = useMemo(() => (t?.items ?? [])
    .filter((i) => i.name.toLowerCase().includes(find.trim().toLowerCase()) && (!cat || (cat === SALE ? !!i.salePrice : i.category === cat)))
    .sort(SORTS.find(([k]) => k === sort)![2]), [t, find, cat, sort]);

  if (!t) return <Waiting />;
  const word = kind === 'salon' ? 'services' : 'styles';
  const cats = t.groups.filter((g) => g.id !== 'other');
  const chips: [string, string][] = [['', 'All'], ...cats.map((g) => [g.id, g.title] as [string, string]), ...(t.items.some((i) => i.salePrice) ? [[SALE, 'On sale'] as [string, string]] : [])];
  const Cards = CARDS[template] ?? FolioCards;
  return (
    <div className="kt-page">
      {!t.items.length ? <Nothing store={t.store} text={`No ${word} yet. Please check back soon.`} /> : (
        <div className="kt-wrap kt-cat">
          <nav aria-label="You are here" className="here"><Link href={`/${t.slug}`}>Home</Link><span aria-hidden="true">/</span><span>All {word}</span></nav>
          <h1>All {word}</h1>
          <div className="tools">
            <label className="kt-find">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.6-4.6" /></svg>
              <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={`Search ${word}`} aria-label={`Search ${word}`} />
            </label>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">{SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
          </div>
          {chips.length > 2 && <div className="kt-slip" role="group" aria-label="Category">{chips.map(([id, label]) => <button key={id} type="button" aria-pressed={cat === id} onClick={() => setCat(id)}>{label}</button>)}</div>}
          <p className="count" role="status">{list.length} {list.length === 1 ? word.slice(0, -1) : word}</p>
          {list.length ? <Cards items={list} /> : <p className="kt-none">Nothing matches. Try another word or category.</p>}
        </div>
      )}
      <StoreFooter store={t.store} slug={t.slug} />
    </div>
  );
}
