'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { Product } from '../../../../lib/types';

/**
 * Moves an opening area on by itself. The timer is the little progress line (Tick): it stops while the mouse or
 * keyboard is on the area, or after Pause, then carries on from where it was. With reduced motion nothing moves alone.
 */
export function useAuto(count: number, onStep: (by: number) => void) {
  const [still, setStill] = useState(true);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const start = useRef<number | null>(null);

  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setStill(q.matches);
    read();
    q.addEventListener('change', read);
    return () => q.removeEventListener('change', read);
  }, []);

  const auto = count > 1 && !still;
  return {
    auto, paused,
    toggle: () => setPaused((p) => !p),
    tick: auto ? { hold: paused || held, onEnd: () => onStep(1) } : null,
    area: {
      onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') setHeld(true); },
      onPointerLeave: () => setHeld(false),
      onFocus: (e: React.FocusEvent) => { if ((e.target as Element).matches(':focus-visible')) setHeld(true); },
      onBlur: () => setHeld(false),
    },
    swipe: {
      onTouchStart: (e: React.TouchEvent) => { start.current = e.touches[0].clientX; },
      onTouchEnd: (e: React.TouchEvent) => {
        const dx = e.changedTouches[0].clientX - (start.current ?? 0);
        if (count > 1 && Math.abs(dx) > 40) onStep(dx < 0 ? 1 : -1);
      },
    },
  };
}
export type Auto = ReturnType<typeof useAuto>;

/** One product at a time, in order. */
export function useTurns(count: number) {
  const [{ at, was }, set] = useState({ at: 0, was: -1 });
  const go = useCallback((to: number) => set((s) => (to === s.at ? s : { at: to, was: s.at })), []);
  const step = useCallback((by: number) => set((s) => ({ at: (s.at + by + count) % count, was: s.at })), [count]);
  return { at, was, go, auto: useAuto(count, step) };
}

export function Tick({ auto, id }: { auto: Auto; id: string | number }) {
  if (!auto.tick) return null;
  return <i key={id} className="kt-tick" aria-hidden="true" data-hold={auto.tick.hold || undefined} onAnimationEnd={auto.tick.onEnd} />;
}

export function PauseButton({ auto }: { auto: Auto }) {
  if (!auto.auto) return null;
  return (
    <button type="button" className="kt-pause" onClick={auto.toggle} aria-label={auto.paused ? 'Play: change products automatically' : 'Pause: stop changing products'}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">{auto.paused ? <path d="M7 4l13 8-13 8z" /> : <path d="M6 4h4v16H6zM14 4h4v16h-4z" />}</svg>
    </button>
  );
}

/** Photos on top of each other. The new one comes in over the one before it (see .kt-stack in store.css). */
export function Stack({ items, on, was, sizes, alt = true, priority }: { items: Product[]; on: string; was?: string; sizes: string; alt?: boolean; priority?: boolean }) {
  return (
    <>
      {items.map((p) => (
        <span key={p.id} className="layer" data-on={p.id === on || undefined} data-was={(p.id === was && p.id !== on) || undefined} data-moved={was !== undefined || undefined}>
          <Image src={p.imageUrls[0]} alt={alt && p.id === on ? p.name : ''} fill className="object-cover" sizes={sizes} priority={priority && p.id === on} />
        </span>
      ))}
    </>
  );
}
