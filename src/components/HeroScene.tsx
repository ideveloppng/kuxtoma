'use client';

import { useEffect, useId, useRef, useState } from 'react';

// Fixed dark palette: the scene looks the same in both themes.
const BG = '#0B0C0E';
const INK = '#F3F3EF';
const MUTED = '#A0A0A8';
const LINE = '#25272C';
const ACCENT = '#6B6CF4';
const GOOD = '#34D399';
const WARM = '#FBBF24';

const RING_R = 30;
const RING_LEN = 2 * Math.PI * RING_R; // 188.5

const STRIPES = Array.from({ length: 6 }, (_, i) => {
  const w = 28.67;
  const x = 32 + i * w;
  return { x, w, fill: i % 2 === 0 ? ACCENT : '#2A2C33' };
});

interface HeroSceneProps {
  /** Replace the drawn scene with a real video (muted, looping). */
  videoSrc?: string;
  /**
   * auto  = fills by width below lg (whole scene, letterboxed, nothing cropped), and covers
   *         its box edge to edge from lg up (the landing hero's two-column layout).
   * width = always fills by width, same letterboxed behaviour as `auto` below lg.
   * panel = always fits its parent panel top-anchored, at every width (the auth pages, where
   *         a headline is overlaid on the scene and must never be covered).
   */
  fit?: 'auto' | 'width' | 'panel';
  className?: string;
}

const FIT_CLASS = {
  auto: 'aspect-[400/320] lg:aspect-auto lg:h-full',
  width: 'aspect-[400/320]',
  panel: 'h-full',
} as const;

/**
 * The composition reads top to bottom, shop / bag / payment, spread across the full viewBox
 * height rather than clustered in one band, so a box that covers (crops) it edge to edge still
 * shows a considered scene rather than artwork with empty canvas beneath it. Module-level, not
 * nested inside HeroScene, so it never remounts on that component's own re-renders.
 */
function SceneArtwork({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <pattern id={`${uid}-grid`} width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke={LINE} strokeWidth="1" />
        </pattern>
      </defs>

      {/* Background runs far past the frame so no edge ever shows in a tall or wide panel. */}
      <rect x="-1200" y="-800" width="2800" height="3200" fill={BG} />
      <rect x="-1200" y="-800" width="2800" height="3200" fill={`url(#${uid}-grid)`} opacity="0.55" />
      <circle cx="10" cy="40" r="190" fill="#101216" />
      <circle cx="410" cy="330" r="230" fill="#0E1013" />
      <circle cx="200" cy="560" r="260" fill="#0F1114" />

      <g className="scene-art">
        {/* Shop — top third */}
        <g className="scene-shop">
          <rect x="36" y="64" width="164" height="140" rx="6" fill="#14161A" stroke={LINE} />
          <line x1="52" x2="184" y1="164" y2="164" stroke={LINE} strokeWidth="2" />
          <rect x="150" y="174" width="26" height="26" rx="3" fill="none" stroke={LINE} />
        </g>
        <g className="scene-awning">
          {STRIPES.map((s, i) => (
            <path key={i} d={`M${s.x} 36h${s.w}v22a${s.w / 2} ${s.w / 2} 0 0 1 -${s.w} 0z`} fill={s.fill} />
          ))}
        </g>

        {/* Products on the shelf */}
        <g className="scene-tile scene-tile-1">
          <rect x="56" y="126" width="30" height="30" rx="6" fill={INK} opacity="0.92" />
          <circle cx="71" cy="141" r="6" fill={BG} opacity="0.75" />
        </g>
        <g className="scene-tile scene-tile-2">
          <rect x="100" y="126" width="30" height="30" rx="6" fill={ACCENT} />
          <rect x="108" y="136" width="14" height="4" rx="2" fill={BG} opacity="0.6" />
        </g>

        {/* Bag — middle third, the item lands here */}
        <g className="scene-bag">
          <path d="M285 292v-12a15 15 0 0 1 30 0v12" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          {/* The product that drops in; its resting place is inside the bag. */}
          <g className="scene-flytile">
            <rect x="144" y="126" width="30" height="30" rx="6" fill={MUTED} />
            <circle cx="159" cy="141" r="6" fill={WARM} />
          </g>
          <rect x="255" y="292" width="90" height="70" rx="8" fill="#1A1C21" stroke={LINE} />
        </g>

        {/* Payment ring and check — bottom third */}
        <g className="scene-ring">
          <circle cx="300" cy="410" r={RING_R} fill="none" stroke={LINE} strokeWidth="4" />
          <circle
            className="scene-ring-arc" cx="300" cy="410" r={RING_R} fill="none" stroke={GOOD} strokeWidth="4"
            strokeLinecap="round" strokeDasharray={RING_LEN} strokeDashoffset="0" transform="rotate(-90 300 410)"
          />
          <text className="scene-naira" x="300" y="420" textAnchor="middle" fontSize="28" fontWeight="500" fill={INK} opacity="0">₦</text>
          <path className="scene-check" d="M286 411l9 9 19-20" fill="none" stroke={GOOD} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="34" strokeDashoffset="0" />
          <circle className="scene-pulse" cx="300" cy="410" r={RING_R} fill="none" stroke={GOOD} strokeWidth="2" opacity="0" />
        </g>
      </g>
    </>
  );
}

/**
 * A storefront opens for business: the awning unfurls, products appear on the shelf, one drops into a bag,
 * and a ring fills around a naira mark and resolves into a "paid" check. Pure SVG and CSS.
 * The base styles are the finished picture, so with reduced motion this is a calm still image.
 */
export default function HeroScene({ videoSrc, fit = 'auto', className = '' }: HeroSceneProps) {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  // Pause the loop whenever the scene is off screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Only add `relative` when the caller has not positioned the scene itself (e.g. `absolute inset-0` in AuthShell).
  const positioned = /(^|\s)(absolute|fixed|sticky)(\s|$)/.test(className);

  const svgBase = 'absolute inset-0 h-full w-full';

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-paused={visible ? 'false' : 'true'}
      className={`hero-scene ${positioned ? '' : 'relative'} w-full overflow-hidden ${FIT_CLASS[fit]} ${className}`}
      style={{ background: BG }}
    >
      {videoSrc ? (
        <video className={`${svgBase} object-cover object-top`} src={videoSrc} autoPlay muted loop playsInline />
      ) : fit === 'panel' ? (
        // Every width: fit the whole scene inside the panel, top-anchored, nothing cropped —
        // this fit always has a headline overlaid near the bottom that the artwork must clear.
        <svg className={svgBase} viewBox="0 0 400 460" preserveAspectRatio="xMidYMin meet" overflow="visible" focusable="false">
          <SceneArtwork uid={uid} />
        </svg>
      ) : (
        <>
          {/* Below lg: fit the whole scene, letterboxed — a short, wide box would crop the
              bottom third (the payment ring) if it covered edge to edge like the desktop version. */}
          <svg className={`${svgBase} lg:hidden`} viewBox="0 0 400 460" preserveAspectRatio="xMidYMin meet" overflow="visible" focusable="false">
            <SceneArtwork uid={`${uid}-m`} />
          </svg>
          {/* lg and up: the split-column hero has no overlaid text, so the scene covers its
              full-height column edge to edge, like a background image on `cover`. */}
          <svg className={`${svgBase} hidden lg:block`} viewBox="0 0 400 460" preserveAspectRatio="xMidYMid slice" overflow="visible" focusable="false">
            <SceneArtwork uid={`${uid}-d`} />
          </svg>
        </>
      )}
    </div>
  );
}
