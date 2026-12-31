'use client';

import { useCallback, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useStore } from '../layout';
import { PauseButton, Stack, Tick, useAuto, useTurns } from './hero';
import { useStorefront, type Storefront } from './useStorefront';
import { Arrow, Banners, Facts, money, Price, ProductSection, PromoCodes, StoreFooter } from './parts';

/* ── Classic: one product at a time beside its photo, with the others to pick from. ── */

function ClassicHero({ shop }: { shop: Storefront }) {
  const { slug } = shop;
  const items = shop.hero.slice(0, 5);
  const { at, was, go, auto } = useTurns(items.length);
  if (!items.length) return null;
  const p = items[at] ?? items[0];
  return (
    <section className="kt-hero-classic" aria-label="Featured products" {...auto.area}>
      <div className="pics kt-stack" {...auto.swipe}>
        <Stack items={items} on={p.id} was={items[was]?.id} sizes="(max-width: 767px) 100vw, 60vw" priority />
      </div>
      <div className="words">
        <div key={p.id} className="now">
          <h1><Link href={`/${slug}/product/${p.id}`}>{p.name}</Link></h1>
          <Price product={p} />
          <Link href={`/${slug}/product/${p.id}`} className="kt-btn kt-btn-light">View product <Arrow /></Link>
        </div>
        {items.length > 1 && (
          <div className="picks" role="group" aria-label="Choose a product">
            {items.map((h, i) => (
              <button key={h.id} type="button" onClick={() => go(i)} aria-pressed={i === at} aria-label={h.name}>
                <span className="shot"><Image src={h.imageUrls[0]} alt="" fill className="object-cover" sizes="72px" /></span>
                <span className="line">{i === at && <Tick auto={auto} id={h.id} />}</span>
              </button>
            ))}
            <PauseButton auto={auto} />
          </div>
        )}
      </div>
    </section>
  );
}

function Classic({ shop }: { shop: Storefront }) {
  const { categories, sections, hero, slug } = shop;
  const last = hero[hero.length - 1];
  return (
    <>
      <ClassicHero shop={shop} />
      <Facts store={shop.store} />
      <PromoCodes codes={shop.codes} slug={slug} />
      {sections.map((s, i) => (
        <div key={s.id}>
          <ProductSection section={s} shop={shop} slide={i === 1} />
          {i === 0 && categories.length > 1 && (
            <section className="kt-band">
              <div className="kt-wrap">
                <h2>Shop by category</h2>
                <div className="kt-cats" data-n={Math.min(categories.length, 6)}>
                  {categories.slice(0, 6).map((c) => (
                    <Link key={c.name} href={c.href}>
                      <span className="shot">{c.image && <Image src={c.image} alt="" fill className="object-cover" sizes="200px" />}</span>
                      <span className="cap"><span>{c.name}</span></span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      ))}
      <Banners store={shop.store} />
      <section className="kt-all">
        <div>
          <h2>Browse the full collection</h2>
          <Link href={`/${slug}/shop`} className="kt-btn kt-btn-light">Shop all {shop.products.length} products <Arrow /></Link>
        </div>
        {last && <div className="pic"><Image src={last.imageUrls[0]} alt="" fill className="object-cover" sizes="(max-width: 767px) 100vw, 50vw" /></div>}
      </section>
    </>
  );
}

/* ── Studio: the shop's name set large over a wall of photos, where one photo changes at a time. ── */

function StudioWall({ shop }: { shop: Storefront }) {
  const { hero, slug } = shop;
  const size = Math.min(3, hero.length);
  const spare = hero.length > size;
  const [wall, setWall] = useState(() => ({ shown: Array.from({ length: size }, (_, i) => i), was: Array.from({ length: size }, () => -1), turn: 0, next: size }));
  const step = useCallback(() => setWall((w) => {
    const spot = w.turn % size;
    const shown = [...w.shown];
    const was = [...w.was];
    was[spot] = shown[spot];
    shown[spot] = w.next % hero.length;
    let next = (w.next + 1) % hero.length;
    while (shown.includes(next)) next = (next + 1) % hero.length;
    return { shown, was, turn: w.turn + 1, next };
  }), [hero.length, size]);
  const auto = useAuto(spare ? hero.length : 1, step);
  if (!size) return null;
  return (
    <div className="kt-wrap wall-box" {...auto.area}>
      <div className="wall" data-n={size}>
        {wall.shown.map((n, spot) => {
          const p = hero[n];
          const before = hero[wall.was[spot]];
          const coming = wall.turn % size === spot && spare ? hero[wall.next] : undefined;
          const layers = [p, before, coming].filter((x, i, a): x is NonNullable<typeof x> => !!x && a.findIndex((y) => y?.id === x.id) === i);
          return (
            <Link key={spot} href={`/${slug}/product/${p.id}`}>
              <span className="shot kt-stack"><Stack items={layers} on={p.id} was={before?.id} sizes="(max-width: 767px) 100vw, 45vw" priority={spot === 0} /></span>
              <span key={p.id} className="cap"><span>{p.name}</span><span className="tnum">{money(p.salePrice ?? p.price)}</span></span>
            </Link>
          );
        })}
      </div>
      {auto.auto && <div className="wall-end"><span className="line"><Tick auto={auto} id={wall.turn} /></span><PauseButton auto={auto} /></div>}
    </div>
  );
}

function Studio({ shop }: { shop: Storefront }) {
  const { store, slug, categories } = shop;
  return (
    <>
      <section className="kt-hero-studio">
        <div className="kt-wrap top" style={{ '--len': Math.max(6, store.name.length) } as React.CSSProperties}>
          <h1>{store.name}</h1>
          <div className="words">
            {store.description && <p>{store.description}</p>}
            <Link href={`/${slug}/shop`} className="kt-btn">Shop the collection <Arrow /></Link>
          </div>
        </div>
        <StudioWall shop={shop} />
      </section>
      <PromoCodes codes={shop.codes} slug={slug} />
      {shop.sections.map((s, i) => (
        <div key={s.id}>
          <ProductSection section={s} shop={shop} lead={i === 1} />
          {i === 0 && categories.length > 1 && (
            <section className="kt-band kt-list">
              <div className="kt-wrap">
                <h2>Shop by category</h2>
                <ul>
                  {categories.slice(0, 8).map((c) => (
                    <li key={c.name}>
                      <Link href={c.href}>
                        <span className="shot">{c.image && <Image src={c.image} alt="" fill className="object-cover" sizes="96px" />}</span>
                        <span className="name">{c.name}</span>
                        <span className="tnum">{c.count} item{c.count === 1 ? '' : 's'}</span>
                        <Arrow size={20} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>
      ))}
      <Banners store={store} />
      <section className="kt-wrap kt-close">
        <h2>See everything in one place</h2>
        <Link href={`/${slug}/shop`} className="kt-btn">Shop all {shop.products.length} products <Arrow /></Link>
      </section>
      <Facts store={store} />
    </>
  );
}

/* ── Market: a stage with a line-up of products beside it, lit one after the other. Search is in the header. ── */

function MarketStage({ shop }: { shop: Storefront }) {
  const { products, slug } = shop;
  // Offers first: this template is for shops that sell on price and choice
  const deals = products.filter((p) => p.salePrice !== undefined && p.stock !== 0 && p.imageUrls[0]);
  const items = [...deals.slice(0, 2), ...shop.hero].filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i).slice(0, 4);
  const { at, was, go, auto } = useTurns(items.length);
  if (!items.length) return null;
  const p = items[at] ?? items[0];
  const off = p.salePrice !== undefined && p.price > 0 ? Math.round((1 - p.salePrice / p.price) * 100) : 0;
  return (
    <section className="kt-wrap kt-hero-market" data-n={items.length} aria-label="Featured products" {...auto.area}>
      <div className="stage" {...auto.swipe}>
        <div key={p.id} className="words">
          {off > 0 && <span className="off">{off}% off</span>}
          <h1><Link href={`/${slug}/product/${p.id}`}>{p.name}</Link></h1>
          <Price product={p} />
          <Link href={`/${slug}/product/${p.id}`} className="kt-btn kt-btn-light">Shop now <Arrow /></Link>
        </div>
        <div className="shot kt-stack"><Stack items={items} on={p.id} was={items[was]?.id} sizes="(max-width: 767px) 55vw, 45vw" priority /></div>
        <PauseButton auto={auto} />
      </div>
      {items.length > 1 && (
        <div className="lineup" role="group" aria-label="Choose a product">
          {items.map((h, i) => (
            <button key={h.id} type="button" onClick={() => go(i)} aria-pressed={i === at} aria-label={h.name}>
              <span className="shot"><Image src={h.imageUrls[0]} alt="" fill className="object-cover" sizes="88px" /></span>
              <span className="what"><span className="name">{h.name}</span><span className="tnum">{money(h.salePrice ?? h.price)}</span></span>
              <span className="line">{i === at && <Tick auto={auto} id={h.id} />}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function Market({ shop }: { shop: Storefront }) {
  const { store, slug, categories, products } = shop;
  return (
    <>
      {categories.length > 1 && (
        <nav className="kt-wrap kt-rounds" aria-label="Categories">
          <div>
            {categories.slice(0, 8).map((c) => (
              <Link key={c.name} href={c.href}>
                <span className="shot">{c.image && <Image src={c.image} alt="" fill className="object-cover" sizes="80px" />}</span>
                <span>{c.name}</span>
              </Link>
            ))}
          </div>
        </nav>
      )}
      <MarketStage shop={shop} />
      <Facts store={store} />
      <PromoCodes codes={shop.codes} slug={slug} />
      {shop.sections.map((s, i) => <ProductSection key={s.id} section={s} shop={shop} slide={i === 1} />)}
      <Banners store={store} />
      <div className="kt-wrap kt-more"><Link href={`/${slug}/shop`} className="kt-btn">See all {products.length} products <Arrow /></Link></div>
    </>
  );
}

const HOMES: Record<string, (p: { shop: Storefront }) => React.ReactNode> = { classic: Classic, studio: Studio, market: Market };

export default function OnlineStore() {
  const { template } = useStore();
  const { data } = useStorefront();

  if (!data) {
    return (
      <div className="kt-page" aria-busy="true">
        <div className="kt-wait-hero" />
        <div className="kt-wrap kt-section"><div className="kt-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="kt-wait" />)}</div></div>
      </div>
    );
  }
  const Home = HOMES[template] ?? Classic;
  return (
    <div className="kt-page">
      {data.products.length ? <Home shop={data} /> : (
        <div className="kt-wrap kt-empty"><h1>{data.store.name}</h1><p>New products are on the way. Please check back soon.</p></div>
      )}
      <StoreFooter store={data.store} slug={data.slug} />
    </div>
  );
}
