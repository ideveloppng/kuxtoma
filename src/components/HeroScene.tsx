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

interface HeroSceneProps {
  /** Replace the drawn scene with a real video (muted, looping). */
  videoSrc?: string;
  /**
   * auto  = fills by width below lg, fits the tall panel by width from the top on lg and up (the landing hero's two-column layout).
   * width = always fills by width.  panel = always fills its parent panel.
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
 * A storefront opens for business: the awning unfurls, products appear on the shelf, one drops into a bag,
 * and a ring fills around a naira mark and resolves into a "paid" check. Pure SVG and CSS.
 * The base styles are the finished picture, so with reduced motion this is a calm still image.
 * Composition stays in the upper part of the frame so text laid over the bottom never overlaps it.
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

  const stripes = Array.from({ length: 6 }, (_, i) => {
    const w = 28.67;
    const x = 32 + i * w;
    return { x, w, fill: i % 2 === 0 ? ACCENT : '#2A2C33' };
  });

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-paused={visible ? 'false' : 'true'}
      className={`hero-scene ${positioned ? '' : 'relative'} w-full overflow-hidden ${FIT_CLASS[fit]} ${className}`}
      style={{ background: BG }}
    >
      {videoSrc ? (
        <video
          className="absolute inset-0 h-full w-full object-cover object-top"
          src={videoSrc} autoPlay muted loop playsInline
        />
      ) : (
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 400 460"
          // 'panel' (the auth pages) keeps the composition pinned to the top so the overlaid
          // headline never touches it. Elsewhere (this has no overlaid text) the scene should
          // read as a full-bleed visual, so it covers its box edge to edge like a background
          // image on `cover`, at the cost of a little off-centre cropping at extreme aspect ratios.
          preserveAspectRatio={fit === 'panel' ? 'xMidYMin meet' : 'xMidYMid slice'}
          overflow="visible"
          focusable="false"
        >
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
          <line x1="-1200" x2="1600" y1="262" y2="262" stroke={LINE} strokeWidth="1" />

          <g className="scene-art">
            {/* Shop */}
            <g className="scene-shop">
              <rect x="36" y="128" width="164" height="122" rx="6" fill="#14161A" stroke={LINE} />
              <line x1="52" x2="184" y1="214" y2="214" stroke={LINE} strokeWidth="2" />
              <rect x="150" y="224" width="26" height="26" rx="3" fill="none" stroke={LINE} />
            </g>
            <g className="scene-awning">
              {stripes.map((s, i) => (
                <path key={i} d={`M${s.x} 100h${s.w}v22a${s.w / 2} ${s.w / 2} 0 0 1 -${s.w} 0z`} fill={s.fill} />
              ))}
            </g>

            {/* Products on the shelf */}
            <g className="scene-tile scene-tile-1">
              <rect x="56" y="182" width="30" height="30" rx="6" fill={INK} opacity="0.92" />
              <circle cx="71" cy="197" r="6" fill={BG} opacity="0.75" />
            </g>
            <g className="scene-tile scene-tile-2">
              <rect x="100" y="182" width="30" height="30" rx="6" fill={ACCENT} />
              <rect x="108" y="192" width="14" height="4" rx="2" fill={BG} opacity="0.6" />
            </g>

            {/* Bag */}
            <g className="scene-bag">
              <path d="M283 186v-12a15 15 0 0 1 30 0v12" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
              {/* The product that drops in; its resting place is inside the bag. */}
              <g className="scene-flytile">
                <rect x="144" y="182" width="30" height="30" rx="6" fill={MUTED} />
                <circle cx="159" cy="197" r="6" fill={WARM} />
              </g>
              <rect x="262" y="198" width="76" height="52" rx="8" fill="#1A1C21" stroke={LINE} />
            </g>

            {/* Payment ring and check */}
            <g className="scene-ring">
              <circle cx="300" cy="110" r={RING_R} fill="none" stroke={LINE} strokeWidth="4" />
              <circle
                className="scene-ring-arc" cx="300" cy="110" r={RING_R} fill="none" stroke={GOOD} strokeWidth="4"
                strokeLinecap="round" strokeDasharray={RING_LEN} strokeDashoffset="0" transform="rotate(-90 300 110)"
              />
              <text className="scene-naira" x="300" y="120" textAnchor="middle" fontSize="28" fontWeight="500" fill={INK} opacity="0">₦</text>
              <path className="scene-check" d="M286 111l9 9 19-20" fill="none" stroke={GOOD} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="34" strokeDashoffset="0" />
              <circle className="scene-pulse" cx="300" cy="110" r={RING_R} fill="none" stroke={GOOD} strokeWidth="2" opacity="0" />
            </g>
          </g>
        </svg>
      )}
    </div>
  );
}
