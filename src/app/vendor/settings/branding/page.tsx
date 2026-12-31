'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../../context/AuthContext';
import { brandToParam, cleanBranding, isHex, PALETTES, TEMPLATE_COLORS } from '../../../../lib/branding';
import { getStoreByVendorId, updateStore } from '../../../../lib/firestore';
import { getStoreTemplates, resolveTemplate } from '../../../../lib/storeTemplates';
import type { Store, StoreBranding } from '../../../../lib/types';
import SettingsNav from '../_components/SettingsNav';
import ShopShot, { VIEWS, type View } from '../_components/ShopShot';

const COLOURS: { key: keyof StoreBranding; label: string; use: string }[] = [
  { key: 'primary', label: 'Primary', use: 'Buttons, the main banner and the footer' },
  { key: 'secondary', label: 'Secondary', use: 'Soft backgrounds, such as the category area' },
  { key: 'accent', label: 'Accent', use: 'Sale prices, sale labels and small highlights' },
];

function ColourField({ label, use, value, onChange }: { label: string; use: string; value: string; onChange: (hex: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const typed = (raw: string) => {
    const v = raw.trim();
    setText(v);
    const full = v.startsWith('#') ? v : `#${v}`;
    if (isHex(full)) onChange(full.toLowerCase());
  };
  const id = `brand-${label.toLowerCase()}`;
  return (
    <div className="kd-colour">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Pick the ${label.toLowerCase()} colour`} />
      <div>
        <label htmlFor={id}>{label}</label>
        <p id={`${id}-use`}>{use}</p>
      </div>
      <input id={id} type="text" value={text} maxLength={7} spellCheck={false} autoComplete="off" aria-describedby={`${id}-use`} onChange={(e) => typed(e.target.value)} onBlur={() => setText(value)} />
    </div>
  );
}

export default function SettingsBrandingPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<View>('desktop');
  const [brand, setBrand] = useState<StoreBranding>({});
  const [first, setFirst] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (window.innerWidth < 640) setView('phone');
    if (user) getStoreByVendorId(user.uid).then((s) => {
      const saved = cleanBranding(s?.branding) ?? {};
      setStore(s); setBrand(saved); setFirst(brandToParam(saved)); setLoading(false);
    });
  }, [user]);

  // The preview recolours itself as you choose, without loading again
  const send = useCallback(() => frame.current?.contentWindow?.postMessage({ type: 'kuxtoma-brand', brand }, window.location.origin), [brand]);
  useEffect(() => {
    send();
    const ready = (e: MessageEvent) => { if (e.origin === window.location.origin && e.data?.type === 'kuxtoma-ready') send(); };
    window.addEventListener('message', ready);
    return () => window.removeEventListener('message', ready);
  }, [send]);

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  const template = resolveTemplate(store);
  const base = TEMPLATE_COLORS[template] ?? TEMPLATE_COLORS.classic;
  const shown = { ...base, ...brand };
  const changed = brandToParam(brand) !== brandToParam(cleanBranding(store?.branding));
  const name = getStoreTemplates(store?.storeType).find((t) => t.id === template)?.name;

  async function save() {
    if (!store) return;
    setSaving(true);
    try {
      await updateStore(store.id, { branding: brand });
      setStore({ ...store, branding: brand });
      toast.success('Your website colours are saved');
    } catch { toast.error('Could not save your colours. Please try again.'); } finally { setSaving(false); }
  }

  return (
    <div className="w-full space-y-4">
      <h1 className="kd-title">Website branding</h1>
      <SettingsNav />
      {!store ? (
        <p className="text-sm text-muted">Set up your store profile first, then choose your colours.</p>
      ) : (
        <>
          <div className="kd-tpl-top">
            <p>Choose your colours. They apply to whichever template you use, and we keep the text on them easy to read.</p>
            <div className="kd-tpl-view" role="group" aria-label="Preview size">
              {(Object.keys(VIEWS) as View[]).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{VIEWS[v].label}</button>)}
            </div>
          </div>
          <div className="kd-branding">
            <div className="kd-branding-set">
              {COLOURS.map((c) => (
                <ColourField key={c.key} label={c.label} use={c.use} value={shown[c.key]} onChange={(hex) => setBrand((b) => ({ ...b, [c.key]: hex }))} />
              ))}
              <h2>Ready-made sets</h2>
              <div className="kd-sets">
                {PALETTES.map((p) => (
                  <button key={p.name} type="button" aria-pressed={brandToParam(brand) === brandToParam(p.colors)} onClick={() => setBrand(p.colors)}>
                    <span aria-hidden="true">{COLOURS.map((c) => <i key={c.key} style={{ background: p.colors[c.key] }} />)}</span>
                    {p.name}
                  </button>
                ))}
              </div>
              <div className="kd-branding-end">
                <button type="button" className="use" disabled={!changed || saving} aria-busy={saving} onClick={save}>{saving ? 'Saving...' : changed ? 'Save colours' : 'Saved'}</button>
                <button type="button" disabled={!Object.keys(brand).length || saving} onClick={() => setBrand({})}>Use template colours</button>
              </div>
            </div>
            <div className="kd-branding-show">
              <ShopShot frame={frame} src={`/${store.slug}?template=${template}&frame=1&brand=${first}`} title="Your website in these colours" view={view} />
              <p>
                <span>{name ? `${name} template` : 'Your website'}{changed ? ', not saved yet' : ''}</span>
                <a href={`/${store.slug}?template=${template}&brand=${brandToParam(brand)}`} target="_blank" rel="noopener noreferrer">Open full preview</a>
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
