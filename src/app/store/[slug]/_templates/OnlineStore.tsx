'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useStore } from '../layout';
import { useStorefront, type Storefront } from './useStorefront';
import { Announcement, Arrow, Banners, money, Price, ProductSection, PromoCodes, StoreFooter } from './parts';

/* ── Classic: the original black and white shop, with the photo shown whole beside the words. ── */

function ClassicHero({ shop }: { shop: Storefront }) {
  const { hero, slug } = shop;
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const touch = useRef<number | null>(null);
  const go = useCallback((by: number) => setAt((n) => (n + by + hero.length) % hero.length), [hero.length]);

  useEffect(() => {
    if (hero.length < 2 || held || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => go(1), 5000);
    return () => clearTimeout(t);
  }, [at, held, hero.length, go]);

  if (!hero.length) return null;
  const p = hero[at] ?? hero[0];
  return (
    <section
      className="kt-hero-classic" aria-label="Featured products"
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - (touch.current ?? 0);
        if (Math.abs(dx) > 40 && hero.length > 1) go(dx < 0 ? 1 : -1);
      }}
    >
      <div className="pics">
        {hero.map((h, i) => (
          <div key={h.id} className="pic" data-on={i === at}>
            <Image src={h.imageUrls[0]} alt={i === at ? h.name : ''} fill className="object-cover" sizes="(max-width: 767px) 100vw, 55vw" priority={i === 0} />
          </div>
        ))}
      </div>
      <div className="words">
        <p className="where">{p.category || shop.store.name}</p>
        <h1><Link href={`/${slug}/product/${p.id}`}>{p.name}</Link></h1>
        <Price product={p} />
        <Link href={`/${slug}/product/${p.id}`} className="kt-btn kt-btn-light">View product <Arrow /></Link>
        {hero.length > 1 && (
          <div className="turn">
            <button type="button" onClick={() => go(-1)} aria-label="Previous product"><Arrow size={16} /></button>
            <button type="button" onClick={() => go(1)} aria-label="Next product"><Arrow size={16} /></button>
            <span className="tnum">{at + 1} of {hero.length}</span>
          </div>
        )}
      </div>
    </section>
  );
}

function Classic({ shop }: { shop: Storefront }) {
  return (
    <>
      <ClassicHero shop={shop} />
      <Banners store={shop.store} />
      <PromoCodes codes={shop.codes} slug={shop.slug} />
      {shop.sections.map((s) => <ProductSection key={s.id} section={s} shop={shop} />)}
      <section className="kt-all">
        <div className="kt-wrap">
          <h2>Browse the full collection</h2>
          <Link href={`/${shop.slug}/shop`} className="kt-btn kt-btn-light">Shop all {shop.products.length} products <Arrow /></Link>
        </div>
      </section>
    </>
  );
}

/* ── Studio: warm paper, large type, tall photos and rows that slide. ── */

function Studio({ shop }: { shop: Storefront }) {
  const { store, hero, slug, categories } = shop;
  const [first, second] = hero;
  return (
    <>
      <section className="kt-wrap kt-hero-studio" data-pics={Math.min(hero.length, 2)}>
        <div className="words">
          <h1>{store.name}</h1>
          {store.description && <p>{store.description}</p>}
          <Link href={`/${slug}/shop`} className="kt-btn">Shop the collection <Arrow /></Link>
        </div>
        {first && (
          <Link href={`/${slug}/product/${first.id}`} className="tall">
            <span className="shot"><Image src={first.imageUrls[0]} alt={first.name} fill className="object-cover" sizes="(max-width: 767px) 100vw, 45vw" priority /></span>
            <span className="cap"><span>{first.name}</span><span className="tnum">{money(first.salePrice ?? first.price)}</span></span>
          </Link>
        )}
        {second && (
          <Link href={`/${slug}/product/${second.id}`} className="small">
            <span className="shot"><Image src={second.imageUrls[0]} alt={second.name} fill className="object-cover" sizes="25vw" /></span>
            <span className="cap"><span>{second.name}</span></span>
          </Link>
        )}
      </section>
      <PromoCodes codes={shop.codes} slug={slug} />
      {shop.sections.map((s, i) => (
        <div key={s.id}>
          <ProductSection section={s} shop={shop} rail />
          {i === 0 && categories.length > 1 && (
            <section className="kt-wrap kt-section">
              <div className="kt-head"><h2>Shop by category</h2></div>
              <div className="kt-cats-tall" data-n={Math.min(categories.length, 4)}>
                {categories.slice(0, 4).map((c) => (
                  <Link key={c.name} href={c.href}>
                    <span className="shot">{c.image && <Image src={c.image} alt="" fill className="object-cover" sizes="(max-width: 767px) 50vw, 25vw" />}</span>
                    <span className="cap"><span>{c.name}</span><span className="tnum">{c.count}</span></span>
                  </Link>
                ))}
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
    </>
  );
}

/* ── Market: categories first and more products per screen. The search field is in the header. ── */

function Market({ shop }: { shop: Storefront }) {
  const { store, hero, slug, categories, products } = shop;
  const deals = products.filter((p) => p.salePrice !== undefined && p.stock !== 0);
  const lead = hero[0];
  const side = [deals.find((p) => p.id !== lead?.id && p.imageUrls[0]), ...hero.slice(1)].filter((p, i, a) => p && a.findIndex((x) => x?.id === p.id) === i).slice(0, 2);
  const facts = [
    store.freeDeliveryAbove ? `Free delivery above ${money(store.freeDeliveryAbove)}` : '',
    store.enableOnlinePayments ? 'Pay online' : '',
    store.enableBankTransfer ? 'Pay by bank transfer' : '',
    store.whatsappNumber ? 'Help on WhatsApp' : '',
  ].filter(Boolean);
  return (
    <>
      {categories.length > 1 && (
        <nav className="kt-wrap kt-rounds" aria-label="Categories">
          <div>
            {categories.map((c) => (
              <Link key={c.name} href={c.href}>
                <span className="shot">{c.image && <Image src={c.image} alt="" fill className="object-cover" sizes="80px" />}</span>
                {c.name}
              </Link>
            ))}
          </div>
        </nav>
      )}
      {lead && (
        <section className="kt-wrap kt-hero-market" data-side={side.length} aria-label="Featured products">
          <Link href={`/${slug}/product/${lead.id}`} className="lead">
            <span className="words">
              <span className="name">{lead.name}</span>
              <Price product={lead} />
              <span className="kt-btn">Shop now <Arrow /></span>
            </span>
            <span className="shot"><Image src={lead.imageUrls[0]} alt="" fill className="object-cover" sizes="(max-width: 767px) 100vw, 40vw" priority /></span>
          </Link>
          {side.map((p) => p && (
            <Link key={p.id} href={`/${slug}/product/${p.id}`} className="side">
              <span className="words"><span className="name">{p.name}</span><Price product={p} /></span>
              <span className="shot"><Image src={p.imageUrls[0]} alt="" fill className="object-cover" sizes="200px" /></span>
            </Link>
          ))}
        </section>
      )}
      {facts.length > 0 && <ul className="kt-wrap kt-facts">{facts.map((f) => <li key={f}>{f}</li>)}</ul>}
      <PromoCodes codes={shop.codes} slug={slug} />
      {shop.sections.map((s) => <ProductSection key={s.id} section={s} shop={shop} />)}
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
      <Announcement store={data.store} />
      {data.products.length ? <Home shop={data} /> : (
        <div className="kt-wrap kt-empty"><h1>{data.store.name}</h1><p>New products are on the way. Please check back soon.</p></div>
      )}
      <StoreFooter store={data.store} slug={data.slug} />
    </div>
  );
}
