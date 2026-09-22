'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { CommerceScene } from './HeroScene';
import { BG, INK, LINE, ACCENT, GOOD, MUTED, WARM } from '../lib/sceneTokens';

const ILLUSTRATIONS = [
  { Scene: CommerceScene, label: 'Sell online: your storefront, an order, a payment confirmed' },
  { Scene: BusinessScene, label: 'One platform for every kind of business' },
  { Scene: GrowthScene, label: 'Watch your sales grow' },
] as const;

const ROTATE_MS = 7000;

/**
 * Three full illustrations sharing one persistent background, shown one at a time and rotating
 * automatically — "Sell online" (HeroScene's storefront/order/payment scene, unchanged), "built
 * for every business type", and "watch your sales grow". A fixed, moderate height rather than
 * stretching to match the page: see the comment on the hero section in app/page.tsx.
 */
export default function HeroCarousel({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Rotate automatically unless the visitor prefers reduced motion — then just show the first one.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = setInterval(() => setActive((i) => (i + 1) % ILLUSTRATIONS.length), ROTATE_MS);
      return () => clearInterval(t);
    }
  }, []);

  const Active = ILLUSTRATIONS[active].Scene;

  return (
    <div
      ref={rootRef}
      role="img"
      aria-label={ILLUSTRATIONS[active].label}
      data-paused={visible ? 'false' : 'true'}
      className={`hero-scene relative w-full overflow-hidden ${className}`}
      style={{ background: BG }}
    >
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 460" preserveAspectRatio="xMidYMid meet" overflow="visible" focusable="false">
        <defs>
          <pattern id={`${uid}-grid`} width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke={LINE} strokeWidth="1" />
          </pattern>
        </defs>
        {/* Background is persistent — it does not reset each time the active illustration changes. */}
        <rect x="-1200" y="-800" width="2800" height="3200" fill={BG} />
        <rect x="-1200" y="-800" width="2800" height="3200" fill={`url(#${uid}-grid)`} opacity="0.55" />
        <circle cx="10" cy="40" r="190" fill="#101216" />
        <circle cx="410" cy="330" r="230" fill="#0E1013" />
        <circle cx="200" cy="560" r="260" fill="#0F1114" />

        {/* Remounted on every rotation (fresh key), so each illustration's own entrance
            animation replays and `carousel-fade-in` triggers cleanly. */}
        <g key={active} className="carousel-fade-in">
          <Active />
        </g>
      </svg>

      {/* Progress dots, one per illustration — also usable to jump straight to one. */}
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
        {ILLUSTRATIONS.map((illus, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Show: ${illus.label}`}
            aria-current={active === i}
            onClick={() => setActive(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${active === i ? 'w-5 bg-[#F3F3EF]' : 'w-1.5 bg-[#3A3D44] hover:bg-[#5B5E66]'}`}
          />
        ))}
      </div>
    </div>
  );
}

/** 2. "Built for every business" — a device frame whose contents cycle through four business
    types: general store, fashion, salon, restaurant. Same viewBox and vertical spread as
    CommerceScene, so it sits identically within the shared background. */
function BusinessScene() {
  return (
    <g className="scene-art">
      <rect x="110" y="40" width="180" height="380" rx="18" fill="#14161A" stroke={LINE} strokeWidth="2" />
      <rect x="180" y="58" width="40" height="6" rx="3" fill={LINE} />

      <g className="illus2-icon illus2-icon-1">
        <path d="M182 200v-6a9 9 0 0 1 18 0v6" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        <path d="M178 200L222 200L226 226A3 3 0 0 1 223 230L177 230A3 3 0 0 1 174 226Z" fill="#1A1C21" stroke={LINE} />
      </g>
      <g className="illus2-icon illus2-icon-2" opacity="0">
        <path d="M185 192L193 185Q200 190 207 185L215 192L210 200L207 197L207 224L193 224L193 197L190 200Z" fill="#1A1C21" stroke={INK} strokeWidth="1.5" />
      </g>
      <g className="illus2-icon illus2-icon-3" opacity="0">
        <circle cx="192" cy="222" r="5" fill="none" stroke={INK} strokeWidth="2" />
        <circle cx="212" cy="222" r="5" fill="none" stroke={INK} strokeWidth="2" />
        <path d="M192 222L214 195M212 222L190 195" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      </g>
      <g className="illus2-icon illus2-icon-4" opacity="0">
        <circle cx="200" cy="210" r="16" fill="none" stroke={INK} strokeWidth="2" />
        <circle cx="194" cy="206" r="2" fill={WARM} />
        <circle cx="207" cy="206" r="2" fill={MUTED} />
        <circle cx="200" cy="217" r="2" fill={MUTED} />
      </g>

      <g>
        <circle className="illus2-dot illus2-dot-1" cx="182" cy="395" r="3" fill={ACCENT} />
        <circle className="illus2-dot illus2-dot-2" cx="194" cy="395" r="3" fill={LINE} />
        <circle className="illus2-dot illus2-dot-3" cx="206" cy="395" r="3" fill={LINE} />
        <circle className="illus2-dot illus2-dot-4" cx="218" cy="395" r="3" fill={LINE} />
      </g>
    </g>
  );
}

/** 3. "Watch your sales grow" — a dashboard card: a big light revenue figure, a positive-trend
    badge, and five bars growing to a stagger. */
function GrowthScene() {
  const bars = [
    { x: 100, h: 50, tone: ACCENT },
    { x: 134, h: 75, tone: ACCENT },
    { x: 168, h: 60, tone: ACCENT },
    { x: 202, h: 95, tone: ACCENT },
    { x: 236, h: 115, tone: GOOD },
  ];
  const baseline = 340;
  return (
    <g className="scene-art">
      <rect x="70" y="60" width="260" height="320" rx="16" fill="#14161A" stroke={LINE} strokeWidth="2" />
      <rect x="94" y="86" width="70" height="8" rx="4" fill={LINE} opacity="0.6" />

      <g className="illus3-figure">
        <text x="94" y="140" fontSize="30" fontWeight="500" fill={MUTED}>₦<tspan fill={INK}>128K</tspan></text>
        <rect x="252" y="114" width="52" height="22" rx="11" fill={GOOD} opacity="0.15" />
        <text x="278" y="129" textAnchor="middle" fontSize="11" fontWeight="600" fill={GOOD}>+18%</text>
      </g>

      {bars.map((b, i) => (
        <rect
          key={i}
          className={`illus3-bar illus3-bar-${i + 1}`}
          x={b.x} y={baseline - b.h} width="20" height={b.h} rx="4" fill={b.tone}
        />
      ))}
      <line x1="94" x2="306" y1={baseline} y2={baseline} stroke={LINE} />
    </g>
  );
}
