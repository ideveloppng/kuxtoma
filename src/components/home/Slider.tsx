'use client';

import { Children, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

/**
 * A plain grid on large screens. On small ones (see `.k-slide` in home.css) it is one row that you swipe, with the next
 * card showing at the edge and a count, dots and arrows underneath. A mouse can drag it too.
 */
export default function Slider({ label, className, ordered, children }: { label: string; className: string; ordered?: boolean; children: React.ReactNode }) {
  const track = useRef<HTMLElement | null>(null);
  const [at, setAt] = useState(0);
  const count = Children.count(children);
  const Track = (ordered ? 'ol' : 'div') as 'div';

  const places = (el: HTMLElement) => {
    const first = (el.children[0] as HTMLElement).offsetLeft;
    return Array.from(el.children, (c) => Math.min((c as HTMLElement).offsetLeft - first, el.scrollWidth - el.clientWidth));
  };
  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: places(el)[Math.max(0, Math.min(count - 1, i))], behavior: still ? 'auto' : 'smooth' });
  };

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const read = () => {
      const p = places(el);
      let best = 0;
      p.forEach((x, i) => { if (Math.abs(x - el.scrollLeft) < Math.abs(p[best] - el.scrollLeft) - 1) best = i; });
      setAt(best);
    };

    let from: { x: number; left: number } | null = null;
    let moved = false;
    const down = (e: PointerEvent) => {
      moved = false;
      if (e.pointerType === 'mouse' && e.button === 0 && el.scrollWidth > el.clientWidth + 2) from = { x: e.clientX, left: el.scrollLeft };
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const by = e.clientX - from.x;
      if (Math.abs(by) > 5) { moved = true; el.classList.add('is-held'); }
      if (moved) el.scrollLeft = from.left - by;
    };
    const up = () => { from = null; el.classList.remove('is-held'); };
    const click = (e: MouseEvent) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } };
    const drag = (e: Event) => { if (from) e.preventDefault(); };

    el.addEventListener('scroll', read, { passive: true });
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('click', click, true);
    el.addEventListener('dragstart', drag);
    return () => {
      el.removeEventListener('scroll', read);
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      el.removeEventListener('click', click, true);
      el.removeEventListener('dragstart', drag);
    };
  }, [count]);

  return (
    <div className={`k-slider ${className}-slider`} role="group" aria-label={label}>
      <Track ref={track as React.RefObject<HTMLDivElement>} className={`k-slide ${className}`}>{children}</Track>
      <div className="k-slide-foot">
        <span className="k-dots" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} className={i === at ? 'is-on' : ''} />)}</span>
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label={`${label}: previous`}><Icon name="arrow" size={20} /></button>
        <button type="button" onClick={() => go(at + 1)} disabled={at === count - 1} aria-label={`${label}: next`}><Icon name="arrow" size={20} /></button>
      </div>
    </div>
  );
}
