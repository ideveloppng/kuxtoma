'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useStore } from '../layout';
import { PauseButton, Stack, Tick, useTurns } from './hero';
import { Arrow, StoreFooter } from './parts';
import { GlossGrid, ParlourCards, RitualRows } from './Cards';
import { Cost, homeGroups, Nothing, Steps, useTrade, Visit, Waiting, type Item, type Trade } from './trade';

const HOW: [string, string][] = [
  ['Pick a service', 'Choose what you would like done.'],
  ['Choose a time', 'See the free times and take the one that suits you.'],
  ['Come in', 'You get a confirmation by email, and we do the rest.'],
];

/* ── Parlour: a booking desk. Pick a service, see its price and time, book. The photo follows the choice. ── */

function Desk({ t }: { t: Trade }) {
  const [group, setGroup] = useState(0);
  const items = t.groups[group].items.slice(0, 5);
  return (
    <section className="kt-wrap kp-hero">
      <div className="say">
        <h1>{t.store.name}</h1>
        {t.store.description && <p>{t.store.description}</p>}
      </div>
      <DeskBox key={group} items={items}>
        {t.groups.length > 1 && (
          <div className="kinds kt-slip" role="group" aria-label="Kind of service">
            {t.groups.map((g, i) => <button key={g.id} type="button" aria-pressed={i === group} onClick={() => setGroup(i)}>{g.title}</button>)}
          </div>
        )}
      </DeskBox>
    </section>
  );
}
function DeskBox({ items, children }: { items: Item[]; children: React.ReactNode }) {
  const { at, was, go, auto } = useTurns(items.length);
  const now = items[at];
  const photos = items.filter((i) => i.imageUrls[0]);
  return (
    <div className="desk" data-pic={photos.length ? '' : undefined} {...auto.area}>
      {photos.length > 0 && <div className="pic kt-stack"><Stack items={photos} on={now.id} was={items[was]?.id} sizes="(max-width: 767px) 100vw, 55vw" alt={false} priority /></div>}
      <div className="box">
        <div className="top"><h2>Book a visit</h2><PauseButton auto={auto} /></div>
        {children}
        <div className="opts" role="group" aria-label="Service">
          {items.map((s, i) => (
            <button key={s.id} type="button" aria-pressed={i === at} onClick={() => go(i)}>
              <i aria-hidden="true" /><span>{s.name}<small>{s.time}</small></span><Cost item={s} />
              <span className="line">{i === at && <Tick auto={auto} id={s.id} />}</span>
            </button>
          ))}
        </div>
        <Link href={now.act} className="kt-btn">Choose a time <Arrow /></Link>
      </div>
    </div>
  );
}

function Parlour({ t }: { t: Trade }) {
  return (
    <>
      <Desk t={t} />
      {t.hours.length > 0 && (
        <section className="kt-wrap kp-week" aria-label="Opening hours">
          <h2>Open this week</h2>
          <ul>{t.hours.map((h) => <li key={h.days} data-shut={h.text === 'Closed' || undefined}><b>{h.days}</b><span className="tnum">{h.text}</span></li>)}</ul>
        </section>
      )}
      {homeGroups(t).map((g) => (
        <section key={g.id} className="kt-wrap kt-section">
          <div className="kt-head"><h2>{g.title}</h2><Link href={`/${t.slug}/services`}>View all <Arrow /></Link></div>
          <ParlourCards items={g.items} />
        </section>
      ))}
      <Steps title="How booking works" steps={HOW} />
      <Visit store={t.store} hours={[]} />
    </>
  );
}

/* ── Ritual: a quiet spa. One arched photo, then each treatment list beside its own picture. ── */

function Ritual({ t }: { t: Trade }) {
  const items = t.hero.slice(0, 5);
  const { at, was, auto } = useTurns(items.length);
  const now = items[at];
  return (
    <>
      <section className="kr-hero" data-pic={now ? '' : undefined} {...auto.area}>
        <h1>{t.store.name}</h1>
        {now && <div className="arch kt-stack" {...auto.swipe}><Stack items={items} on={now.id} was={items[was]?.id} sizes="(max-width: 767px) 72vw, 30vw" priority /></div>}
        {t.store.description && <p className="desc">{t.store.description}</p>}
        <div className="now">
          {now && <Link key={now.id} href={now.href}><b>{now.name}</b><span><span className="tnum">{now.time}</span><Cost item={now} /></span></Link>}
          <span className="line">{now && <Tick auto={auto} id={now.id} />}</span>
          <div className="go"><Link href={now ? now.act : `/${t.slug}/services`} className="kt-btn">{now ? 'Book this' : 'See all services'}</Link><PauseButton auto={auto} /></div>
        </div>
      </section>
      {homeGroups(t).map((g) => {
        const pic = g.items.find((i) => i.imageUrls[0]);
        return (
          <section key={g.id} className="kt-wrap kr-part" data-pic={pic ? '' : undefined} data-few={g.items.length < 4 || undefined}>
            {pic && <div className="shot"><Image src={pic.imageUrls[0]} alt="" fill className="object-cover" sizes="(max-width: 767px) 100vw, 40vw" /></div>}
            <div>
              <h2>{g.title}</h2>
              <RitualRows items={g.items} />
            </div>
          </section>
        );
      })}
      <p className="kr-all"><Link href={`/${t.slug}/services`} className="kt-btn">See every treatment</Link></p>
      <Visit store={t.store} hours={t.hours} title="Come in and rest" />
    </>
  );
}

/* ── Gloss: photo panels side by side. One opens, then the next. On a phone they stack. ── */

function Gloss({ t }: { t: Trade }) {
  const items = t.hero.slice(0, 5);
  const { at, go, auto } = useTurns(items.length);
  const [kind, setKind] = useState('');
  const list = t.items.filter((i) => !kind || i.category === kind);
  return (
    <>
      <section className="kg-hero" {...auto.area}>
        <div className="kt-wrap"><h1>{t.store.name}</h1><div>{t.store.description && <p>{t.store.description}</p>}<PauseButton auto={auto} /></div></div>
        {items.length > 0 && (
          <div className="panels">
            {items.map((s, i) => (
              <div key={s.id} data-on={i === at || undefined}>
                <Image src={s.imageUrls[0]} alt="" fill className="object-cover" sizes="(max-width: 767px) 100vw, 60vw" priority={i === 0} />
                <button type="button" onClick={() => go(i)} aria-expanded={i === at} aria-label={s.name}><span>{s.name}</span></button>
                {i === at && (
                  <div className="open">
                    <p className="name">{s.name}</p>
                    <p><Cost item={s} /> <span className="tnum">{s.time}</span></p>
                    <Link href={s.act} className="kt-btn">Book now</Link>
                  </div>
                )}
                {i === at && <span className="line"><Tick auto={auto} id={s.id} /></span>}
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="kt-wrap kg-all">
        <div className="top">
          <h2>What we do</h2>
          {t.groups.length > 1 && (
            <div className="kt-slip" role="group" aria-label="Kind of service">
              <button type="button" aria-pressed={!kind} onClick={() => setKind('')}>All</button>
              {t.groups.filter((g) => g.id !== 'other').map((g) => <button key={g.id} type="button" aria-pressed={kind === g.id} onClick={() => setKind(g.id)}>{g.title}</button>)}
            </div>
          )}
        </div>
        <GlossGrid key={kind} items={list.slice(0, 8)} />
        {list.length > 8 && <Link href={`/${t.slug}/services`} className="kt-btn">See all {t.items.length} services</Link>}
      </section>
      <Visit store={t.store} hours={t.hours} title="Find the chair" />
    </>
  );
}

const HOMES: Record<string, (p: { t: Trade }) => React.ReactNode> = { parlour: Parlour, ritual: Ritual, gloss: Gloss };

export default function Salon() {
  const { template } = useStore();
  const t = useTrade('salon');
  if (!t) return <Waiting />;
  const Home = HOMES[template] ?? Parlour;
  return (
    <div className="kt-page">
      {t.items.length ? <Home t={t} /> : <Nothing store={t.store} text="The services are being added. Please check back soon." />}
      <StoreFooter store={t.store} slug={t.slug} />
    </div>
  );
}
