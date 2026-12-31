'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Store } from '../../../../lib/types';
import { HeartButton } from '../ProductCard';
import { useStore } from '../layout';
import { CARDS, FolioCards } from './Cards';
import { StoreFooter } from './parts';
import { Cost, type Item } from './trade';

/** One salon service or one fashion style. `facts` are the lines beside the price, `children` anything longer. */
export default function Detail({ store, slug, item, from, back, act, facts, note, related, children }: {
  store: Store; slug: string; item: Item; from?: boolean; back: [string, string]; act: string;
  facts: [string, React.ReactNode][]; note?: string; related: Item[]; children?: React.ReactNode;
}) {
  const { template } = useStore();
  const [at, setAt] = useState(0);
  const pics = item.imageUrls;
  const Cards = CARDS[template] ?? FolioCards;
  return (
    <div className="kt-page">
      <div className="kt-wrap kt-one" data-pic={pics.length ? '' : undefined}>
        <nav aria-label="You are here" className="here"><Link href={`/${slug}`}>Home</Link><span aria-hidden="true">/</span><Link href={back[0]}>{back[1]}</Link></nav>
        {pics.length > 0 && (
          <div className="photos">
            <div className="shot"><Image src={pics[at] ?? pics[0]} alt={item.name} fill className="object-cover" sizes="(max-width: 767px) 100vw, 50vw" priority /></div>
            {pics.length > 1 && (
              <div className="kt-slip" role="group" aria-label="Photos">
                {pics.map((url, i) => <button key={url + i} type="button" onClick={() => setAt(i)} aria-pressed={i === at} aria-label={`Photo ${i + 1}`}><span className="shot"><Image src={url} alt="" fill className="object-cover" sizes="72px" /></span></button>)}
              </div>
            )}
          </div>
        )}
        <div className="words">
          <h1>{item.name}</h1>
          <p className="cost"><Cost item={item} from={from} /></p>
          {item.description && <p className="desc">{item.description}</p>}
          <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {children}
          <div className="act"><Link href={item.act} className="kt-btn">{act}</Link><span className="save"><HeartButton productId={item.id} /></span></div>
          {note && <p className="note">{note}</p>}
        </div>
      </div>
      {related.length > 0 && (
        <section className="kt-wrap kt-section"><div className="kt-head"><h2>You may also like</h2><Link href={back[0]}>View all</Link></div><Cards items={related} /></section>
      )}
      <StoreFooter store={store} slug={slug} />
    </div>
  );
}

export function Missing({ text, href, label }: { text: string; href: string; label: string }) {
  return <div className="kt-page kt-wrap kt-empty"><h1>{text}</h1><p>It may have been removed.</p><Link href={href} className="kt-btn mt-6">{label}</Link></div>;
}
