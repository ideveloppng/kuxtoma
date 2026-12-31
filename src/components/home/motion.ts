'use client';

import { useEffect, useRef } from 'react';

/**
 * One scroll listener for the whole home page. The plain CSS is the finished, still page: `is-live` is only added when
 * scripts run and the visitor has not asked for less movement. Then:
 *   [data-reveal]  gets `is-in` the first time it comes into view
 *   [data-scene]   gets --p, how far it has been scrolled through (0 to 1)
 */
export function useHomeMotion() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const reveals = Array.from(el.querySelectorAll<HTMLElement>('[data-reveal]'));
    const scenes = Array.from(el.querySelectorAll<HTMLElement>('[data-scene]'));
    const vh = () => window.innerHeight;

    // Whatever is already on screen stays put, so nothing blinks on load.
    reveals.forEach((r) => { if (r.getBoundingClientRect().top < vh() * 0.92) r.classList.add('is-in'); });
    el.classList.add('is-live');

    const seen = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((r) => seen.observe(r));

    let frame = 0;
    const measure = () => {
      frame = 0;
      scenes.forEach((s) => {
        const box = s.getBoundingClientRect();
        const travel = box.height - vh();
        const p = travel > 0 ? -box.top / travel : (vh() - box.top) / (vh() + box.height);
        s.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(4));
      });
    };
    const ask = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);

    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      el.classList.remove('is-live');
    };
  }, []);

  return root;
}
