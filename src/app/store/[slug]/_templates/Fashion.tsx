'use client';

import { useCallback, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useStore } from '../layout';
import { PauseButton, Stack, Tick, useAuto, useTurns } from './hero';
import { Arrow, StoreFooter } from './parts';
import { AtelierCards, RunwayLooks } from './Cards';
import { Cost, homeGroups, Nothing, Steps, useTrade, Visit, Waiting, type Item, type Trade } from './trade';

const HOW: [string, string][] = [
  ['Choose a style', 'Start from a piece you like, or send us your own idea.'],
  ['Send your measurements', 'We tell you which ones we need and how to take them.'],
  ['Wear it', 'We cut and sew it for you, then deliver it to your door.'],
];

/** How big the shop name can be. Long names go on two or three lines so they stay large. */
function fitName(name: string, least: number) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  const lines = name.length > 24 ? 3 : name.length > 12 ? 2 : 1;
  const len = lines === 1 ? name.length : Math.max(longest, Math.ceil(name.length / lines) + 2);
  return { style: { '--len': Math.max(least, len) } as React.CSSProperties, 'data-long': lines > 1 || undefined };
}

function Custom({ t }: { t: Trade }) {
  return (
    <section className="kt-custom">
      <div className="kt-wrap">
        <div><h2>Have your own design in mind?</h2><p>Send a photo or a sketch and we will tell you what it takes to make it.</p></div>
        <Link href={`/${t.slug}/custom-request`} className="kt-btn">Ask for a custom piece <Arrow /></Link>
      </div>
    </section>
  );
}
function Pic({ item, sizes }: { item: Item; sizes: string }) {
  return <span className="shot">{item.imageUrls[0] ? <Image src={item.imageUrls[0]} alt="" fill className="object-cover" sizes={sizes} /> : <span className="blank">{item.name}</span>}</span>;
}

/* ── Atelier: made to measure. The style on show comes with its order ticket. ── */

function Atelier({ t }: { t: Trade }) {
  const items = t.hero.slice(0, 5);
  const { at, was, go, auto } = useTurns(items.length);
  const now = items[at];
  return (
    <>
      <section className="ka-hero" data-pic={now ? '' : undefined} {...auto.area}>
        <div className="kt-wrap">
          <div className="say"><h1>{t.store.name}</h1>{t.store.description && <p>{t.store.description}</p>}</div>
          {now && (
            <>
              <div className="pic kt-stack" {...auto.swipe}><Stack items={items} on={now.id} was={items[was]?.id} sizes="(max-width: 767px) 100vw, 45vw" priority /></div>
              <div className="ticket">
                <div key={now.id} className="in">
                  <h2><Link href={now.href}>{now.name}</Link></h2>
                  <p className="cost"><Cost item={now} from /></p>
                  <dl>
                    <div><dt>Making time</dt><dd className="tnum">{now.time.replace('Ready in ', '')}</dd></div>
                    <div><dt>Fit</dt><dd>To your measurements</dd></div>
                  </dl>
                </div>
                <Link href={now.act} className="kt-btn">Order this style <Arrow /></Link>
                <div className="dots">
                  {items.map((s, i) => <button key={s.id} type="button" onClick={() => go(i)} aria-pressed={i === at} aria-label={s.name}><span className="line">{i === at && <Tick auto={auto} id={s.id} />}</span></button>)}
                  <PauseButton auto={auto} />
                </div>
              </div>
            </>
          )}
        </div>
      </section>
      <Steps title="How we make it" steps={HOW} />
      {homeGroups(t).map((g) => (
        <section key={g.id} className="kt-wrap kt-section">
          <div className="kt-head"><h2>{g.title}</h2><Link href={`/${t.slug}/styles`}>View all <Arrow /></Link></div>
          <AtelierCards items={g.items} />
        </section>
      ))}
      <Custom t={t} />
      <Visit store={t.store} hours={[]} title="Visit the studio" />
    </>
  );
}

/* ── Runway: numbered looks. Each comes as a full photo with a close-up of the cloth beside it. ── */

function Runway({ t }: { t: Trade }) {
  const items = t.hero;
  const { at, was, auto } = useTurns(items.length);
  const now = items[at];
  const parts = homeGroups(t);
  return (
    <>
      <section className="kw-hero" data-pic={now ? '' : undefined} {...auto.area}>
        <h1 {...fitName(t.store.name, 5)}>{t.store.name}</h1>
        {now && (
          <>
            <Link href={now.href} className="look kt-stack" tabIndex={-1} aria-hidden="true" {...auto.swipe}><Stack items={items} on={now.id} was={items[was]?.id} sizes="(max-width: 767px) 100vw, 46vw" alt={false} priority /></Link>
            <div className="side">
              <span className="near kt-stack" aria-hidden="true"><Stack items={items} on={now.id} was={items[was]?.id} sizes="(max-width: 767px) 100vw, 46vw" alt={false} /></span>
              <div className="tell">
                <div key={now.id} className="in">
                  <p className="tnum">Look {at + 1} of {items.length}</p>
                  <h2>{now.name}</h2>
                  <Cost item={now} from />
                </div>
                <div className="go"><Link href={now.href} className="kt-btn">See this look</Link><PauseButton auto={auto} /></div>
              </div>
              {auto.auto && <span className="line"><Tick auto={auto} id={now.id} /></span>}
            </div>
          </>
        )}
      </section>
      {t.store.description && <p className="kt-wrap kw-say">{t.store.description}</p>}
      {parts.map((g, i) => (
        <section key={g.id} className="kt-wrap kw-part">
          <div className="top"><h2>{g.title}</h2><p className="tnum">{g.items.length} look{g.items.length === 1 ? '' : 's'}</p></div>
          <RunwayLooks items={g.items} from={parts.slice(0, i).reduce((n, x) => n + x.items.length, 0)} />
        </section>
      ))}
      <p className="kt-wrap kw-all"><Link href={`/${t.slug}/styles`}>See all {t.items.length} looks <Arrow size={22} /></Link></p>
      <Custom t={t} />
      <Visit store={t.store} hours={[]} title="Contact" />
    </>
  );
}

/* ── Folio: a magazine. Two facing pages that turn one at a time, then bigger spreads. ── */

function Spread({ t }: { t: Trade }) {
  const items = t.hero.length % 2 && t.hero.length > 1 ? t.hero.slice(0, -1) : t.hero;
  const halves = [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)].filter((h) => h.length);
  const [turn, setTurn] = useState(0);
  const step = useCallback((by: number) => setTurn((x) => Math.max(0, x + by)), []);
  const auto = useAuto(items.length > 2 ? 2 : 1, step);
  return (
    <section className="kf-hero" data-n={halves.length} {...auto.area}>
      <div className="pages" {...auto.swipe}>
        {halves.map((h, side) => {
          const done = Math.floor((turn + 1 - side) / 2);
          const now = h[done % h.length];
          const before = done > 0 ? h[(done - 1) % h.length] : undefined;
          return (
            <Link key={side} href={now.href} className="kt-stack">
              <Stack items={h} on={now.id} was={before?.id} sizes="50vw" alt={false} priority />
              <span key={now.id} className="line-of"><b>{now.name}</b><Cost item={now} from /></span>
            </Link>
          );
        })}
      </div>
      <div className="mast">
        {auto.auto && <span className="line"><Tick auto={auto} id={turn} /></span>}
        <div className="kt-wrap">
          <h1 {...fitName(t.store.name, 6)}>{t.store.name}</h1>
          {t.store.description && <p>{t.store.description}</p>}
          <PauseButton auto={auto} />
        </div>
      </div>
    </section>
  );
}

function Folio({ t }: { t: Trade }) {
  return (
    <>
      <Spread t={t} />
      {homeGroups(t).map((g, i) => (
        <section key={g.id} className="kf-part" data-flip={i % 2 || undefined}>
          <div className="kt-wrap">
            <div className="lead">
              <h2>{g.title}</h2>
              <Link href={g.items[0].href} className="big"><Pic item={g.items[0]} sizes="(max-width: 767px) 100vw, 55vw" /><span className="credit"><b>{g.items[0].name}</b><Cost item={g.items[0]} from /></span></Link>
            </div>
            {g.items.length > 1 && (
              <div className="rest" data-n={Math.min(4, g.items.length - 1)}>
                {g.items.slice(1, 5).map((s) => <Link key={s.id} href={s.href}><Pic item={s} sizes="(max-width: 767px) 50vw, 22vw" /><span className="credit"><b>{s.name}</b><Cost item={s} from /></span></Link>)}
              </div>
            )}
          </div>
        </section>
      ))}
      <p className="kr-all"><Link href={`/${t.slug}/styles`} className="kt-btn">See every style</Link></p>
      <Custom t={t} />
      <Visit store={t.store} hours={[]} title="Get in touch" />
    </>
  );
}

const HOMES: Record<string, (p: { t: Trade }) => React.ReactNode> = { atelier: Atelier, runway: Runway, folio: Folio };

export default function Fashion() {
  const { template } = useStore();
  const t = useTrade('fashion');
  if (!t) return <Waiting />;
  const Home = HOMES[template] ?? Atelier;
  return (
    <div className="kt-page">
      {t.items.length ? <Home t={t} /> : <Nothing store={t.store} text="The first styles are being added. Please check back soon." />}
      <StoreFooter store={t.store} slug={t.slug} />
    </div>
  );
}
