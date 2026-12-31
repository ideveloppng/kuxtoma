'use client';

import { useEffect, useRef, useState, type Ref } from 'react';

export const VIEWS = { desktop: { label: 'Computer', w: 1280, h: 900 }, phone: { label: 'Phone', w: 390, h: 760 } };
export type View = keyof typeof VIEWS;

/** The vendor's own shop, drawn small. Nothing in it can be clicked. */
export default function ShopShot({ src, title, view, frame }: { src: string; title: string; view: View; frame?: Ref<HTMLIFrameElement> }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const { w, h } = VIEWS[view];
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / w);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);
  return (
    <div className="kd-tpl-shot" data-view={view}>
      <div ref={box} style={{ height: scale ? h * scale : undefined, aspectRatio: scale ? undefined : `${w} / ${h}` }}>
        <iframe ref={frame} key={view} src={src} title={title} loading="lazy" tabIndex={-1} aria-hidden="true" scrolling="no" style={{ width: w, height: h, transform: `scale(${scale})` }} />
      </div>
    </div>
  );
}
