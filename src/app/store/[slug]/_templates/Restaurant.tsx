'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { getProductsForStore } from '../../../../lib/firestore';
import { cartLineKey, DAY_KEYS, DAY_LABELS, getOpenStatus, resolveRestaurantSettings, unitPriceWithModifiers, type OpenStatus } from '../../../../lib/restaurant';
import type { Product, RestaurantSettings, Store } from '../../../../lib/types';
import { useCart, useCategories, useStore } from '../layout';
import { PauseButton, Stack, Tick, useTurns } from './hero';
import { fit } from './Cards';
import MenuItem, { Tags } from './MenuItem';
import { money, StoreFooter } from './parts';
import { clock, joinHours, Nothing, Visit, Waiting, type Hours } from './trade';

/** The opening area of Table and Street already shows the popular dishes, so the list does not repeat them. */
const once = (parts: Part[]) => (parts.length > 1 ? parts.filter((s) => s.key !== '__popular__') : parts);

interface Part { key: string; label: string; items: Product[] }
interface Menu {
  store: Store; slug: string; products: Product[]; hero: Product[]; parts: Part[];
  settings: RestaurantSettings; status: OpenStatus; canAdd: boolean; hours: Hours[];
  q: string; setQ: (q: string) => void;
  /** Adds a dish, or opens it first when it has add-ons. */
  add: (p: Product) => void;
  open: (p: Product) => void;
}

const cost = (p: Product) => unitPriceWithModifiers(p, []);
const hasOptions = (p: Product) => (p.modifierGroups?.length ?? 0) > 0;
const spot = (key: string) => `menu-${encodeURIComponent(key)}`;

function DishPrice({ p }: { p: Product }) {
  const now = cost(p);
  return <span className="kt-price tnum">{hasOptions(p) && 'From '}{now < p.price ? <><span className="kt-now">{money(now)}</span> <s>{money(p.price)}</s></> : money(now)}</span>;
}
function AddButton({ p, menu, children }: { p: Product; menu: Menu; children?: React.ReactNode }) {
  if (p.isSoldOut) return <span className="out">Sold out</span>;
  return <button type="button" className="add" onClick={() => menu.add(p)} aria-label={hasOptions(p) ? `Choose options for ${p.name}` : `Add ${p.name}`}>{children ?? '+'}</button>;
}
function Search({ menu }: { menu: Menu }) {
  return (
    <label className="kt-find">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.6-4.6" /></svg>
      <input type="search" value={menu.q} onChange={(e) => menu.setQ(e.target.value)} placeholder="Search the menu" aria-label="Search the menu" />
    </label>
  );
}
/** Delivery time, pick-up time and smallest order, from the vendor's settings. */
function facts(s: RestaurantSettings): [string, string][] {
  const out: [string, string][] = [];
  if (s.deliveryEnabled) out.push(['Delivery', `About ${s.prepTimeMins + s.deliveryTimeMins} min`]);
  if (s.pickupEnabled) out.push(['Pick-up', `About ${s.prepTimeMins} min`]);
  if (s.minOrderAmount) out.push(['Smallest order', money(s.minOrderAmount)]);
  return out;
}
function State({ menu }: { menu: Menu }) {
  return <p className="kt-state" data-state={menu.status.state}>{menu.status.label.replace(' · ', ', ')}</p>;
}
function ClosedNote({ menu }: { menu: Menu }) {
  if (menu.status.canOrderNow) return null;
  return (
    <p className="kt-shut">
      {menu.status.state === 'paused' ? 'This restaurant has paused orders for now. Please check back soon.'
        : menu.settings.scheduling.enabled ? 'We are closed right now, but you can still order for later.'
        : 'We are closed and not taking orders right now.'}
    </p>
  );
}
const NoMatch = ({ menu }: { menu: Menu }) => (menu.parts.length ? null : <p className="kt-none">No dishes match &ldquo;{menu.q.trim()}&rdquo;.</p>);

/* ── Counter: an ordering screen. Sections on the left, dishes in the middle, the order on the right. ── */

function CounterHero({ menu }: { menu: Menu }) {
  const items = menu.hero.slice(0, 5);
  const { at, was, auto } = useTurns(items.length);
  const p = items[at];
  return (
    <section className="kt-wrap kc-hero" data-pic={p ? '' : undefined} {...auto.area}>
      <div className="about">
        <State menu={menu} />
        <h1>{menu.store.name}</h1>
        {menu.store.description && <p className="desc">{menu.store.description}</p>}
        <dl>{facts(menu.settings).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="tnum">{v}</dd></div>)}</dl>
      </div>
      {p && (
        <div className="dish kt-stack" {...auto.swipe}>
          <Stack items={items} on={p.id} was={items[was]?.id} sizes="(max-width: 767px) 100vw, 55vw" priority />
          <div key={p.id} className="chip"><span><b>{p.name}</b><DishPrice p={p} /></span><AddButton p={p} menu={menu}>{hasOptions(p) ? 'Choose' : 'Add'}</AddButton><span className="line"><Tick auto={auto} id={p.id} /></span></div>
          <PauseButton auto={auto} />
        </div>
      )}
    </section>
  );
}

function Basket({ menu }: { menu: Menu }) {
  const { items, updateQuantity, total } = useCart();
  return (
    <aside className="kc-basket" aria-label="Your order">
      <h2>Your order</h2>
      {items.length === 0 ? <p className="none">Pick a dish and it will show here.</p> : (
        <>
          <ul>
            {items.map((i) => (
              <li key={`${i.productId}:${i.lineKey ?? ''}`}>
                <span className="what">{i.name}{i.modifiers?.length ? <small>{i.modifiers.map((m) => m.optionName).join(', ')}</small> : null}</span>
                <span className="tnum">{money(i.price * i.quantity)}</span>
                <span className="kt-qty">
                  <button type="button" onClick={() => updateQuantity(i.productId, i.quantity - 1, i.variantId, i.lineKey)} aria-label={`One less ${i.name}`}>−</button>
                  <span className="tnum">{i.quantity}</span>
                  <button type="button" onClick={() => updateQuantity(i.productId, i.quantity + 1, i.variantId, i.lineKey)} aria-label={`One more ${i.name}`}>+</button>
                </span>
              </li>
            ))}
          </ul>
          <p className="sum"><span>Subtotal</span><b className="tnum">{money(total)}</b></p>
          <Link href={`/${menu.slug}/checkout`} className="kt-btn">Go to checkout</Link>
        </>
      )}
    </aside>
  );
}

function Counter({ menu }: { menu: Menu }) {
  const { count, total, openCart } = useCart();
  const [at, setAt] = useState('');
  const keys = menu.parts.map((p) => p.key).join('|');

  // The section being read is the last one whose heading has gone past the top third of the screen
  useEffect(() => {
    const read = () => {
      const past = Array.from(document.querySelectorAll<HTMLElement>('.kc-part')).filter((el) => el.getBoundingClientRect().top < window.innerHeight * 0.3);
      setAt(past[past.length - 1]?.dataset.key ?? '');
    };
    read();
    window.addEventListener('scroll', read, { passive: true });
    return () => window.removeEventListener('scroll', read);
  }, [keys]);
  const go = (key: string) => document.getElementById(spot(key))?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

  return (
    <>
      <CounterHero menu={menu} />
      <div className="kt-wrap"><ClosedNote menu={menu} /></div>
      <div className="kt-wrap kc-body">
        <div className="side">
          <Search menu={menu} />
          <nav aria-label="Menu sections" className="kt-slip">
            {menu.parts.map((s, i) => <button key={s.key} type="button" onClick={() => go(s.key)} aria-current={(at ? at === s.key : i === 0) ? 'true' : undefined}>{s.label}<span className="tnum">{s.items.length}</span></button>)}
          </nav>
        </div>
        <div className="list">
          <NoMatch menu={menu} />
          {menu.parts.map((s) => (
            <section key={s.key} id={spot(s.key)} data-key={s.key} className="kc-part">
              <h2>{s.label}</h2>
              {s.items.map((p) => (
                <article key={p.id} data-out={p.isSoldOut || undefined}>
                  <span className="shot">{p.imageUrls[0] && <Image src={p.imageUrls[0]} alt="" fill className="object-cover" sizes="112px" />}</span>
                  <div>
                    <h3><button type="button" onClick={() => menu.open(p)} disabled={p.isSoldOut}>{p.name}</button></h3>
                    {p.description && <p>{p.description}</p>}
                    <Tags product={p} />
                    <DishPrice p={p} />
                  </div>
                  <AddButton p={p} menu={menu} />
                </article>
              ))}
            </section>
          ))}
        </div>
        <Basket menu={menu} />
      </div>
      {count > 0 && <button type="button" className="kc-bar" onClick={openCart}><span>View order ({count})</span><span className="tnum">{money(total)}</span></button>}
    </>
  );
}

/* ── Table: evening dining. A dark page, one dish filling the screen, then the menu set like a printed card. ── */

function Table({ menu }: { menu: Menu }) {
  const items = menu.hero.slice(0, 4);
  const { at, was, auto } = useTurns(items.length);
  const p = items[at];
  const dishes = menu.products.filter((d) => d.imageUrls[0] && !d.isSoldOut);
  const signature = [...dishes.filter((d) => d.isFeatured), ...dishes.filter((d) => !d.isFeatured)].slice(0, 3);
  return (
    <>
      <section className="kn-hero" data-pic={p ? '' : undefined} {...auto.area}>
        {p && <div className="pics kt-stack" {...auto.swipe}><Stack items={items} on={p.id} was={items[was]?.id} sizes="100vw" alt={false} priority /></div>}
        <div className="kt-wrap words">
          <State menu={menu} />
          <h1 style={{ '--len': Math.max(8, menu.store.name.length) } as React.CSSProperties}>{menu.store.name}</h1>
          <div className="low">
            <a href="#menu" className="kt-btn kt-btn-light">See the menu</a>
            {p && <button key={p.id} type="button" className="now" onClick={() => menu.open(p)}><span>{p.name}</span><DishPrice p={p} /></button>}
            <PauseButton auto={auto} />
          </div>
          <span className="line">{p && <Tick auto={auto} id={p.id} />}</span>
        </div>
      </section>
      {menu.store.description && <p className="kt-wrap kn-say">{menu.store.description}</p>}
      <div className="kt-wrap"><ClosedNote menu={menu} /></div>
      {signature.length === 3 && !menu.q && (
        <section className="kt-wrap kn-three" aria-label="From the kitchen">
          {signature.map((d) => (
            <button key={d.id} type="button" onClick={() => menu.open(d)}>
              <span className="shot"><Image src={d.imageUrls[0]} alt="" fill className="object-cover" sizes="(max-width: 639px) 100vw, 33vw" /></span>
              <span className="cap"><span>{d.name}</span><DishPrice p={d} /></span>
            </button>
          ))}
        </section>
      )}
      <section id="menu" className="kt-wrap kn-menu">
        <div className="top"><h2>The menu</h2><Search menu={menu} /></div>
        <NoMatch menu={menu} />
        <div className="cols">
          {once(menu.parts).map((s) => (
            <section key={s.key}>
              <h3>{s.label}</h3>
              <ul>
                {s.items.map((d) => (
                  <li key={d.id} data-out={d.isSoldOut || undefined}>
                    <button type="button" onClick={() => menu.open(d)} disabled={d.isSoldOut} aria-label={`${d.name}, ${money(cost(d))}${d.isSoldOut ? ', sold out' : ''}`}>
                      <span className="row"><span className="name">{d.name}</span><i aria-hidden="true" />{d.isSoldOut ? <span className="out">Sold out</span> : <DishPrice p={d} />}</span>
                      {d.description && <span className="desc">{d.description}</span>}
                      <Tags product={d} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
      <Visit store={menu.store} hours={menu.hours} title="Find your table" />
    </>
  );
}

/* ── Street: quick food, loud and simple. A poster that swaps the dish, then big blocks to tap. ── */

function StreetPoster({ menu }: { menu: Menu }) {
  const items = menu.hero.slice(0, 5);
  const { at, was, go, auto } = useTurns(items.length);
  const p = items[at];
  if (!p) return <section className="ks-hero"><div className="kt-wrap"><h1>{menu.store.name}</h1></div></section>;
  return (
    <section className="ks-hero" aria-label="Popular dishes" {...auto.area}>
      <div className="kt-wrap" {...auto.swipe}>
        <div className="words">
          <State menu={menu} />
          <h1 key={p.id} style={{ '--len': Math.max(6, ...p.name.split(' ').map((w) => w.length)) } as React.CSSProperties}>{p.name}</h1>
          <div className="go">
            <AddButton p={p} menu={menu}>{hasOptions(p) ? 'Choose and add' : 'Add to order'}</AddButton>
            <PauseButton auto={auto} />
          </div>
        </div>
        <div className="plate">
          <div className="round kt-stack"><Stack items={items} on={p.id} was={items[was]?.id} sizes="(max-width: 767px) 90vw, 45vw" priority /></div>
          <span key={p.id} className="tag"><DishPrice p={p} /></span>
        </div>
        {items.length > 1 && (
          <div className="next" role="group" aria-label="Choose a dish">
            {items.map((d, i) => (
              <button key={d.id} type="button" onClick={() => go(i)} aria-pressed={i === at} aria-label={d.name}>
                <span className="shot"><Image src={d.imageUrls[0]} alt="" fill className="object-cover" sizes="64px" /></span>
                <span className="line">{i === at && <Tick auto={auto} id={d.id} />}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Street({ menu }: { menu: Menu }) {
  const [key, setKey] = useState('');
  const parts = once(menu.parts);
  const chosen = parts.filter((s) => s.key === key);
  const shown = !menu.q && chosen.length ? chosen : parts;
  return (
    <>
      <StreetPoster menu={menu} />
      <ul className="ks-facts">{facts(menu.settings).map(([k, v]) => <li key={k}>{k}: <b className="tnum">{v}</b></li>)}</ul>
      <div className="kt-wrap"><ClosedNote menu={menu} /></div>
      {!menu.q && parts.length > 1 && (
        <div className="kt-wrap ks-cats" role="group" aria-label="Menu sections" data-n={Math.min(parts.length, 8)}>
          {parts.slice(0, 8).map((s) => {
            const pic = s.items.find((d) => d.imageUrls[0])?.imageUrls[0];
            return (
              <button key={s.key} type="button" aria-pressed={key === s.key} onClick={() => setKey(key === s.key ? '' : s.key)}>
                <span>{s.label}</span>
                {pic && <span className="shot"><Image src={pic} alt="" fill className="object-cover" sizes="140px" /></span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="kt-wrap ks-find"><Search menu={menu} />{key && !menu.q && <button type="button" onClick={() => setKey('')}>Show the whole menu</button>}</div>
      <NoMatch menu={menu} />
      {shown.map((s) => (
        <section key={s.key} className="kt-wrap ks-part">
          <h2>{s.label}</h2>
          <div className="kt-set ks-tiles" {...fit(s.items.length)}>
            {s.items.map((d) => (
              <article key={d.id} data-out={d.isSoldOut || undefined}>
                {d.imageUrls[0] && <span className="shot"><Image src={d.imageUrls[0]} alt="" fill className="object-cover" sizes="(max-width: 639px) 50vw, 25vw" /></span>}
                <h3><button type="button" onClick={() => menu.open(d)} disabled={d.isSoldOut}>{d.name}</button></h3>
                <Tags product={d} />
                <div className="end"><DishPrice p={d} /><AddButton p={d} menu={menu} /></div>
              </article>
            ))}
          </div>
        </section>
      ))}
      <Visit store={menu.store} hours={menu.hours} title="Come and eat" />
    </>
  );
}

const HOMES: Record<string, (p: { menu: Menu }) => React.ReactNode> = { counter: Counter, table: Table, street: Street };

export default function Restaurant() {
  const slug = useParams().slug as string;
  const { store, template } = useStore();
  const { addItem } = useCart();
  const { setCategories } = useCategories();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [q, setQ] = useState('');
  const [dish, setDish] = useState<Product | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => { setCategories([]); }, [setCategories]);
  useEffect(() => { if (store) getProductsForStore(store.id).then((l) => setProducts(l.filter((p) => p.isActive))); }, [store]);
  // Keep open or closed up to date
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const settings = useMemo(() => resolveRestaurantSettings(store?.restaurant), [store?.restaurant]);
  const status = getOpenStatus(settings, now);
  const canAdd = settings.acceptingOrders && (status.canOrderNow || settings.scheduling.enabled);

  const parts = useMemo(() => {
    const list = products ?? [];
    const find = q.trim().toLowerCase();
    if (find) {
      const hits = list.filter((p) => p.name.toLowerCase().includes(find) || p.description?.toLowerCase().includes(find));
      return hits.length ? [{ key: 'search', label: 'Search results', items: hits }] : [];
    }
    const cats = Array.from(new Set(list.map((p) => p.category).filter(Boolean))) as string[];
    const popular = list.filter((p) => p.isFeatured);
    const rest = list.filter((p) => !p.category);
    return [
      ...(popular.length ? [{ key: '__popular__', label: 'Popular', items: popular }] : []),
      ...cats.map((c) => ({ key: c, label: c, items: list.filter((p) => p.category === c) })),
      ...(rest.length ? [{ key: '__other__', label: cats.length ? 'More' : 'Menu', items: rest }] : []),
    ];
  }, [products, q]);
  const hero = useMemo(() => (products ?? []).filter((p) => p.imageUrls[0] && !p.isSoldOut).sort((a, b) => Number(!!b.isFeatured) - Number(!!a.isFeatured)).slice(0, 6), [products]);
  const hours = useMemo(() => joinHours(DAY_KEYS.map((d) => ({ day: DAY_LABELS[d].slice(0, 3), text: settings.hours[d]?.isOpen ? `${clock(settings.hours[d].open)} to ${clock(settings.hours[d].close)}` : 'Closed' }))), [settings]);
  const close = useCallback(() => setDish(null), []);

  const Home = HOMES[template] ?? Counter;
  const quiet = Home === Counter; // it shows the order on the page

  if (!store || !products) return <Waiting />;

  function add(p: Product) {
    if (p.isSoldOut) return;
    if (hasOptions(p)) { setDish(p); return; }
    if (!canAdd) { toast.error('This restaurant is not taking orders right now.'); return; }
    addItem({ productId: p.id, name: p.name, price: cost(p), imageUrl: p.imageUrls[0], stock: p.stock, lineKey: cartLineKey(p.id, []) }, quiet);
  }

  return (
    <div className="kt-page">
      {products.length ? <Home menu={{ store, slug, products, hero, parts, settings, status, canAdd, hours, q, setQ, add, open: setDish }} />
        : <Nothing store={store} text="The menu is being prepared. Please check back soon." />}
      <StoreFooter store={store} slug={slug} />
      {dish && <MenuItem product={dish} disabled={!canAdd} quiet={quiet} onClose={close} />}
    </div>
  );
}
