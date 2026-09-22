'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { BG, INK, MUTED, LINE, ACCENT, GOOD, WARM } from '../lib/sceneTokens';

const RING_R = 30;
const RING_LEN = 2 * Math.PI * RING_R; // 188.5, also used as-is by HeroCarousel's payment illustration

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
 * The shop / bag / payment content itself, with no background of its own — just the `scene-art`
 * group. Exported so HeroCarousel can show it as one illustration among several, sharing a single
 * persistent background across all of them instead of each carrying (and restarting) its own.
 * Module-level, not nested inside HeroScene, so it never remounts on that component's own re-renders.
 */
export function CommerceScene() {
  return (
    <g className="scene-art">
      {/* 1. Storefront — top third. A door and two windows read as a real building, not
          abstract tiles; a small badge pulses to say "open now". */}
      <g className="scene-shop-body">
        <rect x="36" y="64" width="164" height="140" rx="6" fill="#14161A" stroke={LINE} />
        <rect x="54" y="104" width="28" height="28" rx="3" fill="none" stroke={LINE} />
        <line x1="68" x2="68" y1="104" y2="132" stroke={LINE} />
        <line x1="54" x2="82" y1="118" y2="118" stroke={LINE} />
        <rect x="154" y="104" width="28" height="28" rx="3" fill="none" stroke={LINE} />
        <line x1="168" x2="168" y1="104" y2="132" stroke={LINE} />
        <line x1="154" x2="182" y1="118" y2="118" stroke={LINE} />
        <rect x="101" y="134" width="34" height="70" rx="4" fill="#1A1C21" stroke={LINE} />
        <circle cx="127" cy="170" r="2" fill={INK} />
      </g>
      <g className="scene-awning">
        {STRIPES.map((s, i) => (
          <path key={i} d={`M${s.x} 36h${s.w}v22a${s.w / 2} ${s.w / 2} 0 0 1 -${s.w} 0z`} fill={s.fill} />
        ))}
      </g>
      <circle cx="190" cy="46" r="5" fill={GOOD} />
      <circle className="scene-live-ring" cx="190" cy="46" r="5" fill="none" stroke={GOOD} strokeWidth="2" opacity="0" />

      {/* 2. Order — middle third. An item leaves the store and lands in the customer's
          bag; a count badge confirms it, like a cart notification. */}
      <g className="scene-bag">
        <path d="M285 292v-12a15 15 0 0 1 30 0v12" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        <path d="M265 292L335 292L344 360A4 4 0 0 1 340 364L260 364A4 4 0 0 1 256 360Z" fill="#1A1C21" stroke={LINE} />
        <line x1="270" x2="330" y1="302" y2="302" stroke={LINE} opacity="0.6" />
      </g>
      {/* The order that drops in; its resting place is inside the bag. */}
      <g className="scene-flytile">
        <rect x="95" y="210" width="30" height="30" rx="6" fill={MUTED} />
        <circle cx="110" cy="225" r="6" fill={WARM} />
      </g>
      <g className="scene-order-badge">
        <circle cx="338" cy="296" r="11" fill={ACCENT} />
        <text x="338" y="300" textAnchor="middle" fontSize="13" fontWeight="600" fill={INK}>1</text>
      </g>

      {/* 3. Payment — bottom third. The ring fills and resolves to a check. */}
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
  );
}

/**
 * Full illustration: shared-style background (grid pattern, soft ambient circles, bled far past
 * the frame so no edge ever shows in a tall or wide panel) plus CommerceScene. This is what
 * HeroScene renders — unchanged, still used as-is by AuthShell's tall side panel.
 */
function SceneArtwork({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <pattern id={`${uid}-grid`} width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke={LINE} strokeWidth="1" />
        </pattern>
      </defs>

      <rect x="-1200" y="-800" width="2800" height="3200" fill={BG} />
      <rect x="-1200" y="-800" width="2800" height="3200" fill={`url(#${uid}-grid)`} opacity="0.55" />
      <circle cx="10" cy="40" r="190" fill="#101216" />
      <circle cx="410" cy="330" r="230" fill="#0E1013" />
      <circle cx="200" cy="560" r="260" fill="#0F1114" />

      <CommerceScene />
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
