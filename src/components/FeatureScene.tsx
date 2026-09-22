'use client';

import { useEffect, useId, useRef, useState } from 'react';

// Same fixed dark palette as HeroScene, so the two read as one family.
const INK = '#F3F3EF';
const MUTED = '#A0A0A8';
const LINE = '#25272C';
const ACCENT = '#6B6CF4';
const GOOD = '#34D399';
const WARM = '#FBBF24';

const RING_R = 30;
const RING_LEN = 2 * Math.PI * RING_R; // 188.5, matches HeroScene's payment ring exactly

const STRIPES = Array.from({ length: 4 }, (_, i) => {
  const w = 27;
  const x = 106 + i * w;
  return { x, w, fill: i % 2 === 0 ? ACCENT : '#2A2C33' };
});

export type FeatureKind = 'store' | 'order' | 'pay';

/**
 * A small, single-idea companion to HeroScene: one flat icon-scene per feature, each its own
 * compact loop, meant to sit in a fixed-height card rather than fill a tall panel. Shares
 * HeroScene's palette, motion tokens and the same reduced-motion / off-screen-pause CSS (both
 * use the .hero-scene wrapper class, see globals.css).
 */
export default function FeatureScene({ kind, className = '' }: { kind: FeatureKind; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-paused={visible ? 'false' : 'true'}
      className={`hero-scene relative w-full overflow-hidden ${className}`}
    >
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid meet" overflow="visible" focusable="false">
        <defs>
          <pattern id={`${uid}-grid`} width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M30 0H0V30" fill="none" stroke={LINE} strokeWidth="1" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="320" height="160" fill={`url(#${uid}-grid)`} opacity="0.5" />

        {kind === 'store' && (
          <>
            <g className="scene-shop-body">
              <rect x="110" y="42" width="100" height="68" rx="6" fill="#14161A" stroke={LINE} />
              <rect x="124" y="54" width="16" height="16" rx="2" fill="none" stroke={LINE} />
              <line x1="132" x2="132" y1="54" y2="70" stroke={LINE} />
              <line x1="124" x2="140" y1="62" y2="62" stroke={LINE} />
              <rect x="180" y="54" width="16" height="16" rx="2" fill="none" stroke={LINE} />
              <line x1="188" x2="188" y1="54" y2="70" stroke={LINE} />
              <line x1="180" x2="196" y1="62" y2="62" stroke={LINE} />
              <rect x="145" y="76" width="30" height="34" rx="3" fill="#1A1C21" stroke={LINE} />
              <circle cx="168" cy="93" r="1.5" fill={INK} />
            </g>
            <g className="scene-awning">
              {STRIPES.map((s, i) => (
                <path key={i} d={`M${s.x} 30h${s.w}v12a${s.w / 2} ${s.w / 2} 0 0 1 -${s.w} 0z`} fill={s.fill} />
              ))}
            </g>
            <circle cx="204" cy="34" r="4" fill={GOOD} />
            <circle className="scene-live-ring" cx="204" cy="34" r="4" fill="none" stroke={GOOD} strokeWidth="2" opacity="0" />
          </>
        )}

        {kind === 'order' && (
          <>
            <g className="scene-bag">
              <path d="M148 70v-7a12 12 0 0 1 24 0v7" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
              <path d="M140 70L180 70L186 106A3 3 0 0 1 183 110L137 110A3 3 0 0 1 134 106Z" fill="#1A1C21" stroke={LINE} />
              <line x1="144" x2="176" y1="78" y2="78" stroke={LINE} opacity="0.6" />
            </g>
            <g className="scene-order-item-mini">
              <rect x="150" y="34" width="20" height="20" rx="4" fill={MUTED} />
              <circle cx="160" cy="44" r="4" fill={WARM} />
            </g>
            <g className="scene-order-badge">
              <circle cx="184" cy="74" r="9" fill={ACCENT} />
              <text x="184" y="77.5" textAnchor="middle" fontSize="10" fontWeight="600" fill={INK}>1</text>
            </g>
          </>
        )}

        {kind === 'pay' && (
          <g className="scene-ring">
            <circle cx="160" cy="80" r={RING_R} fill="none" stroke={LINE} strokeWidth="4" />
            <circle
              className="scene-ring-arc" cx="160" cy="80" r={RING_R} fill="none" stroke={GOOD} strokeWidth="4"
              strokeLinecap="round" strokeDasharray={RING_LEN} strokeDashoffset="0" transform="rotate(-90 160 80)"
            />
            <text className="scene-naira" x="160" y="90" textAnchor="middle" fontSize="26" fontWeight="500" fill={INK} opacity="0">₦</text>
            <path className="scene-check" d="M147 81l8 8 17-18" fill="none" stroke={GOOD} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="34" strokeDashoffset="0" />
            <circle className="scene-pulse" cx="160" cy="80" r={RING_R} fill="none" stroke={GOOD} strokeWidth="2" opacity="0" />
          </g>
        )}
      </svg>
    </div>
  );
}
