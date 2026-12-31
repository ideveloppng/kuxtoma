'use client';

import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../../lib/firestore';
import { getStoreTemplates, resolveTemplate } from '../../../../lib/storeTemplates';
import { getStoreTypeConfig } from '../../../../lib/storeTypes';
import type { Store } from '../../../../lib/types';
import SettingsNav from '../_components/SettingsNav';

const VIEWS = { desktop: { label: 'Computer', w: 1280, h: 900 }, phone: { label: 'Phone', w: 390, h: 760 } };
type View = keyof typeof VIEWS;

/** The vendor's own shop, drawn small. Nothing in it can be clicked. */
function Shot({ src, title, view }: { src: string; title: string; view: View }) {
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
        <iframe key={view} src={src} title={title} loading="lazy" tabIndex={-1} aria-hidden="true" scrolling="no" style={{ width: w, height: h, transform: `scale(${scale})` }} />
      </div>
    </div>
  );
}

export default function SettingsTemplatePage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [view, setView] = useState<View>('desktop');

  useEffect(() => {
    if (window.innerWidth < 640) setView('phone');
    if (user) getStoreByVendorId(user.uid).then((s) => { setStore(s); setLoading(false); });
  }, [user]);

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  const templates = getStoreTemplates(store?.storeType);
  const current = resolveTemplate(store);

  async function use(id: string, name: string) {
    if (!store) return;
    setSaving(id);
    try {
      await updateStore(store.id, { template: id });
      setStore({ ...store, template: id });
      toast.success(`Your website now uses ${name}`);
    } catch { toast.error('Could not change the template. Please try again.'); } finally { setSaving(null); }
  }

  return (
    <div className="w-full space-y-4">
      <h1 className="kd-title">Website template</h1>
      <SettingsNav />
      {!store ? (
        <p className="text-sm text-muted">Set up your store profile first, then choose how your website looks.</p>
      ) : (
        <>
          <div className="kd-tpl-top">
            <p>
              {templates.length
                ? <>Pick a look for your {getStoreTypeConfig(store.storeType).label.toLowerCase()} website. Your products, prices and orders stay the same.</>
                : <>Your website uses the standard design for {getStoreTypeConfig(store.storeType).label.toLowerCase()} stores.</>}
            </p>
            {templates.length > 0 && (
              <div className="kd-tpl-view" role="group" aria-label="Preview size">
                {(Object.keys(VIEWS) as View[]).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{VIEWS[v].label}</button>)}
              </div>
            )}
          </div>
          <ul className="kd-tpls">
            {templates.map((t) => {
              const on = t.id === current;
              return (
                <li key={t.id} data-on={on || undefined}>
                  <Shot src={`/${store.slug}?template=${t.id}&frame=1`} title={`${t.name} template`} view={view} />
                  <div className="kd-tpl-info">
                    <h2>{t.name}{on && <span>In use</span>}</h2>
                    <p>{t.desc} Best for: {t.bestFor.toLowerCase()}.</p>
                    <div>
                      <button type="button" className="use" aria-label={on ? undefined : `Use ${t.name}`} disabled={on || saving !== null} aria-busy={saving === t.id} onClick={() => use(t.id, t.name)}>
                        {on ? 'In use' : saving === t.id ? 'Saving...' : 'Use this'}
                      </button>
                      <a href={`/${store.slug}?template=${t.id}`} target="_blank" rel="noopener noreferrer" aria-label={`Preview ${t.name} in a new tab`}>Preview</a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
