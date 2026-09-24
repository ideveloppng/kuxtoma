'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import { getProductsForStore, formatCurrency } from '../../../lib/firestore';
import type { Product, ModifierGroup } from '../../../lib/types';
import {
  DIETARY_TAGS, resolveRestaurantSettings, getOpenStatus,
  validateModifierSelection, resolveModifiers, unitPriceWithModifiers, cartLineKey,
  type ModifierSelection,
} from '../../../lib/restaurant';
import { useStore, useCart, useCategories } from './layout';

const CONTAINER = 'max-w-5xl mx-auto px-5 sm:px-8';
const POPULAR = '__popular__';

function TagBadges({ product }: { product: Product }) {
  if (!product.dietaryTags?.length) return null;
  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {product.dietaryTags.map((t) => (
        <span key={t} className="rounded-full text-[0.75rem] font-medium border border-[#E5E5E5] text-[#737373] px-1.5 py-0.5">
          {DIETARY_TAGS.find((d) => d.value === t)?.label ?? t}
        </span>
      ))}
    </div>
  );
}

// ─── Item modal (add-ons, quantity, note) ─────────────────────────────────────

function MenuItemModal({ product, disabled, onClose }: { product: Product; disabled: boolean; onClose: () => void }) {
  const { addItem } = useCart();
  const groups: ModifierGroup[] = product.modifierGroups ?? [];
  const [selection, setSelection] = useState<ModifierSelection>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  function toggle(g: ModifierGroup, optionId: string) {
    setSelection((prev) => {
      const cur = prev[g.id] ?? [];
      if (g.maxSelect <= 1) return { ...prev, [g.id]: cur[0] === optionId ? (g.required ? cur : []) : [optionId] };
      if (cur.includes(optionId)) return { ...prev, [g.id]: cur.filter((x) => x !== optionId) };
      if (cur.length >= g.maxSelect) { toast(`Choose up to ${g.maxSelect} for ${g.name}`); return prev; }
      return { ...prev, [g.id]: [...cur, optionId] };
    });
  }

  const modifiers = resolveModifiers(groups, selection);
  const unit = unitPriceWithModifiers(product, modifiers);
  const error = validateModifierSelection(groups, selection);

  function handleAdd() {
    if (disabled) return;
    if (error) { toast.error(error); return; }
    const trimmed = note.trim();
    addItem({
      productId: product.id,
      name: product.name,
      price: unit,
      imageUrl: product.imageUrls[0],
      stock: product.stock,
      quantity: qty,
      modifiers: modifiers.length ? modifiers : undefined,
      note: trimmed || undefined,
      lineKey: cartLineKey(product.id, modifiers, trimmed),
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white w-full sm:max-w-lg max-h-[92vh] flex flex-col">
        {product.imageUrls[0] && (
          <div className="relative w-full h-44 sm:h-56 bg-[#F5F5F5] flex-shrink-0 rounded-lg">
            <Image src={product.imageUrls[0]} alt={product.name} fill className="object-cover" sizes="512px" />
          </div>
        )}
        <button onClick={onClose} aria-label="Close" className="absolute top-3 right-3 w-8 h-8 bg-white/90 text-lg leading-none rounded-full">×</button>

        <div className="overflow-y-auto px-5 py-5 space-y-5">
          <div>
            <h3 className="text-lg font-medium tracking-tight text-[#0A0A0A]">{product.name}</h3>
            {product.description && <p className="text-sm text-[#737373] mt-1">{product.description}</p>}
            <TagBadges product={product} />
          </div>

          {groups.map((g) => (
            <div key={g.id}>
              <div className="flex items-baseline justify-between mb-2">
                <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">{g.name}</p>
                <p className="text-[0.6875rem] text-[#737373]">
                  {g.required ? 'Required' : 'Optional'}{g.maxSelect > 1 ? ` · up to ${g.maxSelect}` : ''}
                </p>
              </div>
              <div className="border border-[#E5E5E5] divide-y divide-[#E5E5E5]">
                {g.options.map((o) => {
                  const on = (selection[g.id] ?? []).includes(o.id);
                  return (
                    <button
                      key={o.id} type="button"
                      disabled={o.isSoldOut}
                      onClick={() => toggle(g, o.id)}
                      className="w-full flex items-center justify-between px-4 py-3 text-left disabled:opacity-40"
                    >
                      <span className="flex items-center gap-3">
                        <span className={`w-4 h-4 border flex items-center justify-center ${g.maxSelect > 1 ? '' : 'rounded-full'} ${on ? 'bg-black border-black' : 'border-[#CCCCCC]'}`}>
                          {on && <span className={`w-1.5 h-1.5 bg-white ${g.maxSelect > 1 ? '' : 'rounded-full'}`} />}
                        </span>
                        <span className="text-sm text-[#0A0A0A]">{o.name}{o.isSoldOut ? ' (sold out)' : ''}</span>
                      </span>
                      {o.price > 0 && <span className="text-sm text-[#737373] tnum">+{formatCurrency(o.price)}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div>
            <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-2">Special instructions</p>
            <textarea
              value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2}
              placeholder="Allergies, no pepper, extra napkins…"
              className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black resize-none rounded-lg"
            />
          </div>
        </div>

        <div className="border-t border-[#E5E5E5] px-5 py-4 flex items-center gap-3 flex-shrink-0">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-9 h-9 border border-[#E5E5E5] hover:border-black rounded-lg">−</button>
            <span className="w-6 text-center text-sm font-medium">{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(20, q + 1))} className="w-9 h-9 border border-[#E5E5E5] hover:border-black rounded-lg">+</button>
          </div>
          <button
            type="button" onClick={handleAdd} disabled={disabled}
            className="flex-1 bg-black text-white py-3 text-[0.6875rem] font-medium uppercase tracking-[0.14em] hover:bg-black/80 disabled:opacity-40 transition-colors"
          >
            {disabled ? 'Ordering unavailable' : `Add · ${formatCurrency(unit * qty)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Storefront ───────────────────────────────────────────────────────────────

export default function RestaurantStorefront() {
  const { store } = useStore();
  const { addItem } = useCart();
  const { setCategories } = useCategories();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<string>('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Product | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => { setCategories([]); }, [setCategories]);

  useEffect(() => {
    if (!store) return;
    getProductsForStore(store.id).then((p) => {
      setProducts(p.filter((x) => x.isActive));
      setLoading(false);
    });
  }, [store]);

  // Keep the open/closed banner fresh.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const settings = useMemo(() => resolveRestaurantSettings(store?.restaurant), [store?.restaurant]);
  const status = getOpenStatus(settings, now);
  const canAdd = settings.acceptingOrders && (status.canOrderNow || settings.scheduling.enabled);

  const popular = useMemo(() => products.filter((p) => p.isFeatured), [products]);
  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))) as string[],
    [products],
  );
  const tabs = useMemo(
    () => [...(popular.length ? [{ key: POPULAR, label: 'Popular' }] : []), ...categories.map((c) => ({ key: c, label: c }))],
    [popular.length, categories],
  );
  const q = search.trim().toLowerCase();

  function itemsFor(key: string): Product[] {
    if (key === POPULAR) return popular;
    return products.filter((p) => (p.category ?? '') === key);
  }

  // Search overrides tabs; otherwise show every section in order so the page scrolls like a menu.
  const sections = useMemo(() => {
    if (q) {
      const hits = products.filter((p) => p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q));
      return hits.length ? [{ key: 'search', label: `Results for “${search.trim()}”`, items: hits }] : [];
    }
    const cats = categories.map((c) => ({ key: c, label: c, items: itemsFor(c) }));
    const uncategorised = products.filter((p) => !p.category);
    return [
      ...(popular.length ? [{ key: POPULAR, label: 'Popular', items: popular }] : []),
      ...cats,
      ...(uncategorised.length ? [{ key: '__other__', label: categories.length ? 'More' : 'Menu', items: uncategorised }] : []),
    ];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, categories, popular, q]);

  function jumpTo(key: string) {
    setTab(key);
    document.getElementById(`menu-${encodeURIComponent(key)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleAdd(p: Product) {
    if (p.isSoldOut) return;
    if ((p.modifierGroups?.length ?? 0) > 0) { setOpen(p); return; }
    if (!canAdd) { toast.error('This restaurant is not taking orders right now.'); return; }
    addItem({
      productId: p.id, name: p.name, price: unitPriceWithModifiers(p, []),
      imageUrl: p.imageUrls[0], stock: p.stock, lineKey: cartLineKey(p.id, []),
    });
  }

  const statusDot = status.state === 'open' ? 'bg-green-500' : status.state === 'paused' ? 'bg-amber-500' : 'bg-red-500';

  return (
    <div className="bg-white min-h-screen">
      {/* Header */}
      <div className="relative bg-[#0A0A0A] text-white">
        {store?.bannerUrl && (
          <Image src={store.bannerUrl} alt="" fill priority className="object-cover opacity-40" sizes="100vw" />
        )}
        <div className={`${CONTAINER} relative py-10 sm:py-14`}>
          <h1 className="text-3xl sm:text-4xl font-medium tracking-tight">{store?.name}</h1>
          {store?.description && <p className="text-sm text-white/70 mt-2 max-w-xl">{store.description}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-5 text-[0.75rem]">
            <span className="flex items-center gap-2 font-medium uppercase tracking-[0.14em]">
              <span className={`w-2 h-2 rounded-full ${statusDot}`} /> {status.label}
            </span>
            {settings.deliveryEnabled && <span className="text-white/70">Delivery · ~{settings.prepTimeMins + settings.deliveryTimeMins} min</span>}
            {settings.pickupEnabled && <span className="text-white/70">Pickup · ~{settings.prepTimeMins} min</span>}
            {settings.minOrderAmount ? <span className="text-white/70 tnum">Min. order {formatCurrency(settings.minOrderAmount)}</span> : null}
          </div>
        </div>
      </div>

      {!status.canOrderNow && (
        <div className="bg-amber-50 border-b border-amber-300">
          <p className={`${CONTAINER} py-3 text-[12px] text-amber-800`}>
            {status.state === 'paused'
              ? 'This restaurant has paused orders for now. Please check back soon.'
              : settings.scheduling.enabled
              ? `We're closed right now, but you can still schedule an order for later. (${status.label})`
              : `We're closed and not taking orders right now. (${status.label})`}
          </p>
        </div>
      )}

      {/* Sticky tabs + search */}
      <div className="sticky top-0 z-30 bg-white border-b border-[#E5E5E5]">
        <div className={`${CONTAINER} py-3 flex items-center gap-3`}>
          <div className="flex-1 flex gap-1 overflow-x-auto scrollbar-hide">
            {tabs.map((t) => (
              <button
                key={t.key} onClick={() => jumpTo(t.key)}
                className={`rounded-full whitespace-nowrap px-3 py-1.5 text-[0.75rem] font-medium border transition-colors ${
                  tab === t.key ? 'border-black bg-black text-white' : 'border-transparent text-[#737373] hover:text-[#0A0A0A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <input
            type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu"
            className="w-36 sm:w-56 border border-[#E5E5E5] px-3 py-2 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black rounded-lg"
          />
        </div>
      </div>

      {/* Menu */}
      <div className={`${CONTAINER} py-8 space-y-10`}>
        {loading ? (
          <div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 bg-[#F0F0F0] animate-pulse rounded-lg" />)}</div>
        ) : sections.length === 0 ? (
          <p className="text-sm text-[#737373] text-center py-16">{q ? 'No dishes match your search.' : 'The menu is being prepared. Check back soon.'}</p>
        ) : (
          sections.map((sec) => (
            <section key={sec.key} id={`menu-${encodeURIComponent(sec.key)}`} className="scroll-mt-24">
              <h2 className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-4">{sec.label}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sec.items.map((p) => {
                  const price = unitPriceWithModifiers(p, []);
                  const hasOptions = (p.modifierGroups?.length ?? 0) > 0;
                  return (
                    <div key={`${sec.key}-${p.id}`} className={`flex gap-4 border border-[#E5E5E5] p-3  rounded-lg ${p.isSoldOut ? 'opacity-60' : ''}`}>
                      <button type="button" onClick={() => handleAdd(p)} disabled={p.isSoldOut} className="flex-1 min-w-0 text-left">
                        <p className="text-sm font-medium text-[#0A0A0A]">{p.name}</p>
                        {p.description && <p className="text-[12px] text-[#737373] mt-1 line-clamp-2">{p.description}</p>}
                        <TagBadges product={p} />
                        <p className="text-sm mt-2">
                          <span className="font-medium text-[#0A0A0A] tnum">{hasOptions ? 'From ' : ''}{formatCurrency(price)}</span>
                          {price < p.price && <span className="ml-2 text-[0.75rem] text-[#AAAAAA] line-through tnum">{formatCurrency(p.price)}</span>}
                        </p>
                      </button>
                      <div className="relative w-24 h-24 flex-shrink-0">
                        {p.imageUrls[0] ? (
                          <Image src={p.imageUrls[0]} alt={p.name} fill className="object-cover" sizes="96px" />
                        ) : (
                          <div className="w-full h-full bg-[#F5F5F5]" />
                        )}
                        {p.isSoldOut ? (
                          <span className="absolute inset-x-0 bottom-0 bg-black/70 text-white text-[0.625rem] font-medium uppercase tracking-[0.14em] text-center py-1">Sold out</span>
                        ) : (
                          <button
                            type="button" onClick={() => handleAdd(p)} aria-label={`Add ${p.name}`}
                            className="absolute -bottom-2 -right-2 w-8 h-8 bg-black text-white text-lg leading-none hover:bg-black/80 rounded-full"
                          >
                            +
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {open && <MenuItemModal product={open} disabled={!canAdd} onClose={() => setOpen(null)} />}
    </div>
  );
}
