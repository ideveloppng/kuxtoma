// A vendor's own website colours. Everything derived from them is checked for contrast here,
// so text stays readable whatever the vendor picks.
import type { StoreBranding } from './types';

type RGB = [number, number, number];
const WHITE: RGB = [255, 255, 255];
const INK: RGB = [17, 17, 17];

export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const hex = (c: RGB) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/** `part` of a, the rest b. */
const mix = (a: RGB, b: RGB, part: number) => a.map((v, i) => v * part + b[i] * (1 - part)) as RGB;
const light = (c: RGB) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

/** White or near-black, whichever reads better. White wins when both are fine. */
const textOn = (bg: RGB): RGB => (contrast(WHITE, bg) >= 4.5 || contrast(WHITE, bg) > contrast(INK, bg) ? WHITE : INK);
/** The colour as a background: shaded a touch if neither white nor near-black quite reads on it. */
const solid = (c: RGB): RGB => {
  for (let p = 1; p > 0; p -= 0.02) { const s = mix(c, INK, p); if (contrast(textOn(s), s) >= 4.6) return s; }
  return c;
};
/** A quieter version of the text colour that still reads. */
const quietOn = (bg: RGB): RGB => {
  const on = textOn(bg);
  for (const p of [0.68, 0.76, 0.84, 0.92]) if (contrast(mix(on, bg, p), bg) >= 4.6) return mix(on, bg, p);
  return on;
};
/** The colour itself, darkened only as far as it must be to work as text. */
const asText = (c: RGB, bg: RGB): RGB => {
  for (let p = 1; p > 0; p -= 0.06) if (contrast(mix(c, INK, p), bg) >= 4.6) return mix(c, INK, p);
  return INK;
};

export function cleanBranding(b?: StoreBranding | null): StoreBranding | null {
  if (!b) return null;
  const out: StoreBranding = {};
  if (isHex(b.primary)) out.primary = b.primary;
  if (isHex(b.secondary)) out.secondary = b.secondary;
  if (isHex(b.accent)) out.accent = b.accent;
  return Object.keys(out).length ? out : null;
}

/** Templates whose page is not plain white, and its colour. Keep in step with store.css and trades.css. */
const TINTED: Record<string, string> = { studio: '#f6f3ec', market: '#f4f5f7', ritual: '#eff1ea', atelier: '#f4f6f9' };

/** Colours for the shop frame, laid over the template's own (see store.css). */
export function brandVars(branding: StoreBranding | null | undefined, template: string): Record<string, string> {
  const b = cleanBranding(branding);
  const v: Record<string, string> = {};
  if (!b) return v;
  let page: RGB = TINTED[template] ? rgb(TINTED[template]) : WHITE;
  if (b.secondary) {
    const s = solid(rgb(b.secondary));
    v['--k-band'] = hex(s);
    v['--k-on-band'] = hex(textOn(s));
    v['--k-on-band-soft'] = hex(quietOn(s));
    // Templates with a tinted page get a lighter tint, so the secondary areas still stand out.
    if (TINTED[template]) page = mix(s, WHITE, contrast(INK, s) >= 13 ? 0.42 : 0.08);
    v['--k-bg'] = hex(page);
    v['--k-card'] = hex(mix(INK, page, 0.05));
    v['--k-line'] = hex(mix(INK, page, 0.12));
    v['--k-mute'] = hex(quietOn(mix(INK, page, 0.05)));
  }
  if (b.primary) {
    const p = solid(rgb(b.primary));
    v['--k-fill'] = hex(p);
    v['--k-on'] = hex(textOn(p));
    // Cards on a page in the main colour: a step away from the text, so it stays easy to read
    v['--k-fill-card'] = hex(mix(textOn(p)[0] > 127 ? [0, 0, 0] : [255, 255, 255], p, 0.16));
    v['--k-on-soft'] = hex(quietOn(p));
    v['--k-on-line'] = hex(mix(textOn(p), p, 0.24));
  }
  if (b.accent) {
    const a = rgb(b.accent);
    v['--k-accent'] = hex(solid(a));
    v['--k-on-accent'] = hex(textOn(solid(a)));
    v['--k-accent-text'] = hex(asText(a, mix(INK, page, 0.05))); // also read on the card colour
  }
  return v;
}

/** Colours in the address of a preview: 1f4d3a-eef2e6-c2571a, with x for "as the template". */
export const brandToParam = (b: StoreBranding | null) => [b?.primary, b?.secondary, b?.accent].map((c) => (isHex(c) ? c.slice(1) : 'x')).join('-');
export const brandFromParam = (s: string): StoreBranding => {
  const [primary, secondary, accent] = s.split('-').map((c) => `#${c}`);
  return cleanBranding({ primary, secondary, accent }) ?? {};
};

/** What each template uses when the vendor has not picked a colour. Keep in step with store.css. */
export const TEMPLATE_COLORS: Record<string, Required<StoreBranding>> = {
  classic: { primary: '#0a0a0a', secondary: '#f3f2ef', accent: '#b42318' },
  studio: { primary: '#211e19', secondary: '#e6dfcf', accent: '#a03a1c' },
  market: { primary: '#14161a', secondary: '#e4e8f0', accent: '#b42318' },
  counter: { primary: '#1d4a34', secondary: '#edf1e6', accent: '#b8400f' },
  table: { primary: '#17120f', secondary: '#33271f', accent: '#8a5a1f' },
  street: { primary: '#141414', secondary: '#ffc629', accent: '#c8261b' },
  parlour: { primary: '#5a1f33', secondary: '#f5e1de', accent: '#a83248' },
  ritual: { primary: '#2f4237', secondary: '#d9e1d0', accent: '#77532f' },
  gloss: { primary: '#c4154f', secondary: '#fde8ef', accent: '#c4154f' },
  atelier: { primary: '#1c2740', secondary: '#cdd6e3', accent: '#a8322a' },
  runway: { primary: '#0a0a0a', secondary: '#efefef', accent: '#c93400' },
  folio: { primary: '#3c4125', secondary: '#e3e6d2', accent: '#825200' },
};

export const PALETTES: { name: string; colors: Required<StoreBranding> }[] = [
  { name: 'Forest', colors: { primary: '#1f4d3a', secondary: '#eaf0e4', accent: '#c2571a' } },
  { name: 'Ocean', colors: { primary: '#12406b', secondary: '#e3eef6', accent: '#d9642b' } },
  { name: 'Plum', colors: { primary: '#5b2245', secondary: '#f7e9f0', accent: '#b5446e' } },
  { name: 'Cocoa', colors: { primary: '#4a2c1d', secondary: '#f4e8db', accent: '#a8501f' } },
  { name: 'Violet', colors: { primary: '#4d3fc4', secondary: '#eceafc', accent: '#c2410c' } },
  { name: 'Sun', colors: { primary: '#f2b51d', secondary: '#fbf3dc', accent: '#1d5c8a' } },
];
