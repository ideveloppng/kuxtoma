'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import type { ModifierGroup, Product } from '../../../../lib/types';
import { cartLineKey, DIETARY_TAGS, resolveModifiers, unitPriceWithModifiers, validateModifierSelection, type ModifierSelection } from '../../../../lib/restaurant';
import { useCart } from '../layout';
import { money } from './parts';

export function Tags({ product }: { product: Product }) {
  if (!product.dietaryTags?.length) return null;
  return <span className="kt-diet">{product.dietaryTags.map((t) => <span key={t}>{DIETARY_TAGS.find((d) => d.value === t)?.label ?? t}</span>)}</span>;
}

/** One dish: its add-ons, how many, and a note for the kitchen. */
export default function MenuItem({ product, disabled, quiet, onClose }: { product: Product; disabled: boolean; quiet?: boolean; onClose: () => void }) {
  const { addItem } = useCart();
  const groups: ModifierGroup[] = product.modifierGroups ?? [];
  const [selection, setSelection] = useState<ModifierSelection>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  function toggle(g: ModifierGroup, id: string) {
    setSelection((prev) => {
      const cur = prev[g.id] ?? [];
      if (g.maxSelect <= 1) return { ...prev, [g.id]: cur[0] === id ? (g.required ? cur : []) : [id] };
      if (cur.includes(id)) return { ...prev, [g.id]: cur.filter((x) => x !== id) };
      if (cur.length >= g.maxSelect) { toast(`Choose up to ${g.maxSelect} for ${g.name}`); return prev; }
      return { ...prev, [g.id]: [...cur, id] };
    });
  }

  const modifiers = resolveModifiers(groups, selection);
  const unit = unitPriceWithModifiers(product, modifiers);
  const error = validateModifierSelection(groups, selection);

  function add() {
    if (disabled) return;
    if (error) { toast.error(error); return; }
    const text = note.trim();
    addItem({
      productId: product.id, name: product.name, price: unit, imageUrl: product.imageUrls[0], stock: product.stock, quantity: qty,
      modifiers: modifiers.length ? modifiers : undefined, note: text || undefined, lineKey: cartLineKey(product.id, modifiers, text),
    }, quiet);
    onClose();
  }

  return (
    <div className="kt-dish">
      <div className="back" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={product.name} className="box">
        <button type="button" onClick={onClose} aria-label="Close" className="shut">×</button>
        <div className="in">
          {product.imageUrls[0] && <div className="pic"><Image src={product.imageUrls[0]} alt="" fill className="object-cover" sizes="512px" /></div>}
          <div className="txt">
            <h2>{product.name}</h2>
            {product.description && <p>{product.description}</p>}
            <Tags product={product} />
            {groups.map((g) => (
              <fieldset key={g.id}>
                <legend>{g.name}<span>{g.required ? 'Required' : 'Optional'}{g.maxSelect > 1 ? `, up to ${g.maxSelect}` : ''}</span></legend>
                {g.options.map((o) => {
                  const on = (selection[g.id] ?? []).includes(o.id);
                  return (
                    <button key={o.id} type="button" aria-pressed={on} disabled={o.isSoldOut} onClick={() => toggle(g, o.id)}>
                      <i data-many={g.maxSelect > 1 || undefined} aria-hidden="true" />
                      <span>{o.name}{o.isSoldOut ? ' (sold out)' : ''}</span>
                      {o.price > 0 && <span className="tnum">+{money(o.price)}</span>}
                    </button>
                  );
                })}
              </fieldset>
            ))}
            <label>Note for the kitchen
              <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} placeholder="Allergies, no pepper, extra napkins" />
            </label>
          </div>
        </div>
        <div className="end">
          <span className="kt-qty">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="One less">−</button>
            <span className="tnum">{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="One more">+</button>
          </span>
          <button type="button" className="kt-btn" onClick={add} disabled={disabled}>{disabled ? 'Not taking orders' : `Add ${money(unit * qty)}`}</button>
        </div>
      </div>
    </div>
  );
}
