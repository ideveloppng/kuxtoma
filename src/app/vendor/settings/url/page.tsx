'use client';
import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore, checkSlugAvailable, checkSubdomainAvailable } from '../../../../lib/firestore';
import type { Store } from '../../../../lib/types';
import Button from '../../../../components/Button';
import toast from 'react-hot-toast';
import SettingsNav from '../_components/SettingsNav';

export default function SettingsUrlPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [slugInput, setSlugInput] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle'|'checking'|'available'|'taken'|'invalid'>('idle');
  const [savingSlug, setSavingSlug] = useState(false);
  const slugDebounceRef = useRef<ReturnType<typeof setTimeout>|null>(null);
  const [subdomainInput, setSubdomainInput] = useState('');
  const [subdomainStatus, setSubdomainStatus] = useState<'idle'|'checking'|'available'|'taken'|'invalid'>('idle');
  const [savingSubdomain, setSavingSubdomain] = useState(false);
  const subdomainDebounceRef = useRef<ReturnType<typeof setTimeout>|null>(null);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) { setSlugInput(s.slug); setSubdomainInput(s.subdomain ?? ''); }
      setLoading(false);
    });
  }, [user]);

  function handleSlugChange(raw: string) {
    const cleaned = raw.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    setSlugInput(cleaned);
    if (slugDebounceRef.current) clearTimeout(slugDebounceRef.current);
    if (!cleaned || cleaned === store?.slug) { setSlugStatus('idle'); return; }
    if (cleaned.length < 2) { setSlugStatus('invalid'); return; }
    setSlugStatus('checking');
    slugDebounceRef.current = setTimeout(async () => {
      const available = await checkSlugAvailable(cleaned, store?.id);
      setSlugStatus(available ? 'available' : 'taken');
    }, 500);
  }

  async function saveSlug() {
    if (!store || !slugInput || slugInput === store.slug) return;
    if (slugStatus !== 'available') { toast.error('Choose an available slug first'); return; }
    setSavingSlug(true);
    try {
      const stillAvailable = await checkSlugAvailable(slugInput, store.id);
      if (!stillAvailable) { setSlugStatus('taken'); toast.error('This slug was just taken. Please choose another.'); return; }
      await updateStore(store.id, { slug: slugInput });
      setStore((prev) => prev ? { ...prev, slug: slugInput } : null);
      setSlugStatus('idle');
      toast.success('Store URL updated');
    } catch { toast.error('Failed to update URL'); } finally { setSavingSlug(false); }
  }

  function handleSubdomainChange(raw: string) {
    const cleaned = raw.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    setSubdomainInput(cleaned);
    if (subdomainDebounceRef.current) clearTimeout(subdomainDebounceRef.current);
    if (!cleaned || cleaned === store?.subdomain) { setSubdomainStatus('idle'); return; }
    if (cleaned.length < 2) { setSubdomainStatus('invalid'); return; }
    setSubdomainStatus('checking');
    subdomainDebounceRef.current = setTimeout(async () => {
      const available = await checkSubdomainAvailable(cleaned, store?.id);
      setSubdomainStatus(available ? 'available' : 'taken');
    }, 500);
  }

  async function saveSubdomain() {
    if (!store) return;
    const val = subdomainInput.trim() || undefined;
    if (!val) {
      setSavingSubdomain(true);
      try {
        await updateStore(store.id, { subdomain: undefined });
        setStore((prev) => prev ? { ...prev, subdomain: undefined } : null);
        setSubdomainStatus('idle');
        toast.success('Custom subdomain removed');
      } catch { toast.error('Failed to save'); } finally { setSavingSubdomain(false); }
      return;
    }
    if (subdomainStatus !== 'available') { toast.error('Choose an available subdomain first'); return; }
    setSavingSubdomain(true);
    try {
      const stillAvailable = await checkSubdomainAvailable(val, store.id);
      if (!stillAvailable) { setSubdomainStatus('taken'); toast.error('This subdomain was just taken.'); return; }
      await updateStore(store.id, { subdomain: val });
      setStore((prev) => prev ? { ...prev, subdomain: val } : null);
      setSubdomainStatus('idle');
      toast.success(`Subdomain set — ${val}.kuxtoma.com`);
    } catch { toast.error('Failed to save'); } finally { setSavingSubdomain(false); }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Settings</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Store URL</h2>
      </div>
      <SettingsNav />

      {/* Slug */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Store URL</p>
        </div>
        <div className="px-6 py-5 space-y-3">
          <p className="text-[11px] text-[#737373] leading-relaxed">
            Your store is accessible at <span className="font-mono font-bold text-[#0A0A0A]">/store/{store?.slug}</span>. Only lowercase letters, numbers, and hyphens.
          </p>
          <div className="flex gap-2 items-start">
            <div className="flex-1">
              <div className="flex items-center border border-[#E5E5E5] focus-within:border-black transition-colors bg-[#F5F5F5]">
                <span className="px-3 text-[11px] text-[#AAAAAA] border-r border-[#E5E5E5] py-3 whitespace-nowrap select-none">/store/</span>
                <input value={slugInput} onChange={(e) => handleSlugChange(e.target.value)} placeholder="your-store-name"
                  className="flex-1 px-3 py-3 text-sm bg-transparent text-[#0A0A0A] focus:outline-none" />
                {slugStatus !== 'idle' && (
                  <span className="px-3 text-[11px] font-bold whitespace-nowrap">
                    {slugStatus === 'checking'  && <span className="text-[#AAAAAA]">checking…</span>}
                    {slugStatus === 'available' && <span className="text-green-600">✓ available</span>}
                    {slugStatus === 'taken'     && <span className="text-red-500">✗ taken</span>}
                    {slugStatus === 'invalid'   && <span className="text-red-500">too short</span>}
                  </span>
                )}
              </div>
            </div>
            <Button onClick={saveSlug} loading={savingSlug} disabled={!slugInput || slugInput === store?.slug || slugStatus !== 'available'} type="button">Save</Button>
          </div>
          {slugInput !== store?.slug && slugStatus === 'available' && (
            <p className="text-[11px] text-amber-600 leading-relaxed">Heads up: changing your URL will break any existing links you have shared.</p>
          )}
        </div>
      </div>

      {/* Subdomain — Growth/Premium only */}
      {store && ['growth', 'premium'].includes(store.plan ?? '') && (
        <div id="subdomain" className="border border-[#E5E5E5] bg-white scroll-mt-6">
          <div className="px-6 py-5 border-b border-[#E5E5E5] flex items-center gap-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Custom Subdomain</p>
            <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 bg-[#0A0A0A] text-white">Growth</span>
          </div>
          <div className="px-6 py-5 space-y-3">
            <p className="text-[11px] text-[#737373] leading-relaxed">
              Set a subdomain so customers can access your store at <span className="font-mono font-bold text-[#0A0A0A]">[your-name].kuxtoma.com</span>.
            </p>
            <div className="flex gap-2 items-start">
              <div className="flex-1">
                <div className="flex items-center border border-[#E5E5E5] focus-within:border-black transition-colors bg-[#F5F5F5]">
                  <input value={subdomainInput} onChange={(e) => handleSubdomainChange(e.target.value)} placeholder="mystore"
                    className="flex-1 px-3 py-3 text-sm bg-transparent text-[#0A0A0A] focus:outline-none" />
                  <span className="px-3 text-[11px] text-[#AAAAAA] border-l border-[#E5E5E5] py-3 whitespace-nowrap select-none">.kuxtoma.com</span>
                  {subdomainStatus !== 'idle' && (
                    <span className="px-3 text-[11px] font-bold whitespace-nowrap">
                      {subdomainStatus === 'checking'  && <span className="text-[#AAAAAA]">checking…</span>}
                      {subdomainStatus === 'available' && <span className="text-green-600">✓ available</span>}
                      {subdomainStatus === 'taken'     && <span className="text-red-500">✗ taken</span>}
                      {subdomainStatus === 'invalid'   && <span className="text-red-500">too short</span>}
                    </span>
                  )}
                </div>
              </div>
              <Button onClick={saveSubdomain} loading={savingSubdomain}
                disabled={subdomainInput === (store?.subdomain ?? '') || (!!subdomainInput && subdomainStatus !== 'available')} type="button">Save</Button>
            </div>
            {store.subdomain && (
              <p className="text-[11px] text-[#737373]">
                Active: <span className="font-mono font-bold text-[#0A0A0A]">{store.subdomain}.kuxtoma.com</span>{' — '}
                <button type="button" className="text-red-500 hover:underline"
                  onClick={async () => {
                    setSavingSubdomain(true);
                    try {
                      await updateStore(store.id, { subdomain: undefined });
                      setStore((prev) => prev ? { ...prev, subdomain: undefined } : null);
                      setSubdomainInput(''); setSubdomainStatus('idle');
                      toast.success('Custom subdomain removed');
                    } catch { toast.error('Failed to remove'); } finally { setSavingSubdomain(false); }
                  }}>Remove</button>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
