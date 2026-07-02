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

  // Slug
  const [slugInput, setSlugInput] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle'|'checking'|'available'|'taken'|'invalid'>('idle');
  const [savingSlug, setSavingSlug] = useState(false);
  const slugDebounceRef = useRef<ReturnType<typeof setTimeout>|null>(null);

  // Subdomain
  const [subdomainInput, setSubdomainInput] = useState('');
  const [subdomainStatus, setSubdomainStatus] = useState<'idle'|'checking'|'available'|'taken'|'invalid'>('idle');
  const [savingSubdomain, setSavingSubdomain] = useState(false);
  const subdomainDebounceRef = useRef<ReturnType<typeof setTimeout>|null>(null);

  // Custom domain — standard (.store / .shop)
  const [nameInput, setNameInput]   = useState('');
  const [tldStatus, setTldStatus]   = useState<Record<string, 'idle'|'checking'|'available'|'taken'|'in_use'|'error'>>({});
  const [selectedTld, setSelectedTld] = useState<string | null>(null);
  const [requestingDomain, setRequestingDomain] = useState(false);
  const [removingDomain, setRemovingDomain]     = useState(false);
  const nameDebounceRef = useRef<ReturnType<typeof setTimeout>|null>(null);

  // Custom domain — special (.com / .ng)
  const [showSpecial, setShowSpecial]           = useState(false);
  const [specialDomainInput, setSpecialDomainInput] = useState('');
  const [specialAvailability, setSpecialAvailability] = useState<'idle'|'checking'|'available'|'taken'|'in_use'|'invalid'|'error'>('idle');
  const [requestingSpecial, setRequestingSpecial]   = useState(false);
  const specialDebounceRef = useRef<ReturnType<typeof setTimeout>|null>(null);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) {
        setSlugInput(s.slug);
        setSubdomainInput(s.subdomain ?? '');
      }
      setLoading(false);
    });
  }, [user]);

  // ── Slug ────────────────────────────────────────────────────────────────────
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

  // ── Subdomain ───────────────────────────────────────────────────────────────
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

  // ── Custom domain — standard (.store / .shop) ───────────────────────────────
  function handleNameChange(raw: string) {
    const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    setNameInput(cleaned);
    setSelectedTld(null);
    if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
    if (!cleaned) { setTldStatus({}); return; }
    setTldStatus({ '.store': 'checking', '.shop': 'checking' });
    nameDebounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/domain/availability?name=${encodeURIComponent(cleaned)}`);
        const json = await res.json() as { tlds?: Record<string, string> };
        if (json.tlds) setTldStatus(json.tlds as Record<string, 'available'|'taken'|'in_use'>);
      } catch { setTldStatus({}); }
    }, 600);
  }

  async function requestDomain() {
    if (!store || !user || !nameInput || !selectedTld) return;
    const domain = `${nameInput}${selectedTld}`;
    setRequestingDomain(true);
    try {
      const res = await fetch('/api/domain/request', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ storeId: store.id, vendorId: user.uid, domain, requestType: 'standard' }),
      });
      const json = await res.json() as { success?: boolean; domain?: string; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Failed to submit request'); return; }
      setStore((prev) => prev ? { ...prev, customDomain: json.domain, customDomainStatus: 'pending', customDomainRequestType: 'standard' } : null);
      toast.success('Domain requested — our team will set it up for you');
    } catch { toast.error('Request failed'); } finally { setRequestingDomain(false); }
  }

  // ── Custom domain — special (.com / .ng) ────────────────────────────────────
  function handleSpecialDomainChange(raw: string) {
    const cleaned = raw.trim().toLowerCase().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    setSpecialDomainInput(cleaned);
    if (specialDebounceRef.current) clearTimeout(specialDebounceRef.current);
    if (!cleaned) { setSpecialAvailability('idle'); return; }
    if (!/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned)) { setSpecialAvailability('invalid'); return; }
    setSpecialAvailability('checking');
    specialDebounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/domain/availability?domain=${encodeURIComponent(cleaned)}`);
        const json = await res.json() as { available?: boolean; reason?: string };
        if (json.available) setSpecialAvailability('available');
        else if (json.reason === 'in_use') setSpecialAvailability('in_use');
        else if (json.reason === 'error') setSpecialAvailability('error');
        else setSpecialAvailability('taken');
      } catch { setSpecialAvailability('error'); }
    }, 600);
  }

  async function requestSpecialDomain() {
    if (!store || !user || !specialDomainInput.trim()) return;
    setRequestingSpecial(true);
    try {
      const res = await fetch('/api/domain/request', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ storeId: store.id, vendorId: user.uid, domain: specialDomainInput.trim(), requestType: 'special' }),
      });
      const json = await res.json() as { success?: boolean; domain?: string; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Failed to submit request'); return; }
      setStore((prev) => prev ? { ...prev, customDomain: json.domain, customDomainStatus: 'pending', customDomainRequestType: 'special' } : null);
      toast.success('Request submitted — our team will review and get back to you');
    } catch { toast.error('Request failed'); } finally { setRequestingSpecial(false); }
  }

  async function removeDomain() {
    if (!store || !user) return;
    setRemovingDomain(true);
    try {
      const res = await fetch('/api/domain/remove', {
        method:  'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ storeId: store.id, vendorId: user.uid }),
      });
      const json = await res.json() as { success?: boolean; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Failed to cancel request'); return; }
      setStore((prev) => prev ? { ...prev, customDomain: undefined, customDomainStatus: undefined, customDomainRequestType: undefined } : null);
      setNameInput(''); setSelectedTld(null); setTldStatus({});
      setSpecialDomainInput(''); setSpecialAvailability('idle'); setShowSpecial(false);
      toast.success('Domain request cancelled');
    } catch { toast.error('Request failed'); } finally { setRemovingDomain(false); }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  const domainStatusBadge = (s: Store['customDomainStatus']) => {
    if (s === 'active')  return <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 bg-green-600 text-white">Active</span>;
    if (s === 'pending') return <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 bg-amber-500 text-white">Pending DNS</span>;
    if (s === 'failed')  return <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 bg-red-500 text-white">Failed</span>;
    return null;
  };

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

      {/* Custom Domain — Premium only */}
      {store?.plan === 'premium' && (
        <div id="custom-domain" className="border border-[#E5E5E5] bg-white scroll-mt-6">
          <div className="px-6 py-5 border-b border-[#E5E5E5] flex items-center gap-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Custom Domain</p>
            <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 bg-[#7C3AED] text-white">Premium</span>
            {store.customDomainStatus && domainStatusBadge(store.customDomainStatus)}
          </div>
          <div className="px-6 py-5 space-y-5">

            {/* ── No domain yet ── */}
            {!store.customDomain && (
              <>
                {/* Standard: .store / .shop */}
                <div className="space-y-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1">Choose your store name</p>
                    <p className="text-[11px] text-[#737373]">Included with your Premium plan — pick a <span className="font-mono font-bold text-[#0A0A0A]">.store</span> or <span className="font-mono font-bold text-[#0A0A0A]">.shop</span> domain at no extra cost.</p>
                  </div>

                  <div className="flex items-center border border-[#E5E5E5] focus-within:border-black transition-colors bg-[#F5F5F5]">
                    <input
                      value={nameInput}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder="mystorename"
                      className="flex-1 px-3 py-3 text-sm bg-transparent text-[#0A0A0A] focus:outline-none"
                    />
                    {Object.keys(tldStatus).length > 0 && tldStatus['.store'] === 'checking' && (
                      <span className="px-3 text-[11px] text-[#AAAAAA]">checking…</span>
                    )}
                  </div>

                  {/* TLD option cards */}
                  {nameInput && Object.keys(tldStatus).length > 0 && tldStatus['.store'] !== 'checking' && (
                    <>
                      {(tldStatus['.store'] === 'error' || tldStatus['.shop'] === 'error') && (
                        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2">
                          Could not check availability — please try again in a moment.
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-3">
                        {['.store', '.shop'].map((tld) => {
                          const s = tldStatus[tld];
                          const isAvailable = s === 'available';
                          const isSelected  = selectedTld === tld;
                          const labelText = s === 'available' ? 'Available' : s === 'in_use' ? 'In use' : s === 'error' ? 'Try again' : 'Taken';
                          const labelColor = isSelected ? 'text-white/70' : isAvailable ? 'text-green-600' : s === 'error' ? 'text-amber-500' : 'text-red-400';
                          return (
                            <button
                              key={tld}
                              type="button"
                              disabled={!isAvailable}
                              onClick={() => setSelectedTld(isSelected ? null : tld)}
                              className={`flex items-center justify-between px-4 py-3 border text-left transition-colors
                                ${isSelected ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white' : ''}
                                ${isAvailable && !isSelected ? 'border-[#E5E5E5] bg-white hover:border-[#0A0A0A] cursor-pointer' : ''}
                                ${!isAvailable ? 'border-[#E5E5E5] bg-[#F5F5F5] opacity-50 cursor-not-allowed' : ''}
                              `}
                            >
                              <span className={`font-mono font-bold text-sm ${isSelected ? 'text-white' : 'text-[#0A0A0A]'}`}>
                                {nameInput}{tld}
                              </span>
                              <span className={`text-[9px] font-bold uppercase tracking-widest ${labelColor}`}>
                                {labelText}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {selectedTld && (
                    <Button onClick={requestDomain} loading={requestingDomain} type="button">
                      Request {nameInput}{selectedTld}
                    </Button>
                  )}
                </div>

                {/* Divider */}
                <div className="border-t border-[#E5E5E5]" />

                {/* Special: .com / .ng */}
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowSpecial((v) => !v)}
                    className="flex items-center gap-2 text-[11px] font-bold text-[#737373] hover:text-[#0A0A0A] transition-colors"
                  >
                    <span>{showSpecial ? '▾' : '▸'}</span>
                    Want a .com or .ng domain instead?
                  </button>

                  {showSpecial && (
                    <div className="space-y-3 pl-4 border-l-2 border-[#E5E5E5]">
                      <p className="text-[11px] text-[#737373] leading-relaxed">
                        .com and .ng domains are not included by default but you can request one. Our team will review and contact you — additional costs may apply.
                      </p>
                      <div className="flex gap-2">
                        <div className="flex-1 flex items-center border border-[#E5E5E5] focus-within:border-black transition-colors bg-[#F5F5F5]">
                          <input
                            value={specialDomainInput}
                            onChange={(e) => handleSpecialDomainChange(e.target.value)}
                            placeholder="mystore.com"
                            className="flex-1 px-3 py-3 text-sm bg-transparent text-[#0A0A0A] focus:outline-none"
                          />
                          {specialAvailability !== 'idle' && (
                            <span className="px-3 text-[11px] font-bold whitespace-nowrap">
                              {specialAvailability === 'checking'  && <span className="text-[#AAAAAA]">checking…</span>}
                              {specialAvailability === 'available' && <span className="text-green-600">✓ available</span>}
                              {specialAvailability === 'taken'     && <span className="text-red-500">✗ taken</span>}
                              {specialAvailability === 'in_use'    && <span className="text-red-500">✗ in use</span>}
                              {specialAvailability === 'invalid'   && <span className="text-red-500">invalid</span>}
                              {specialAvailability === 'error'     && <span className="text-amber-500">try again</span>}
                            </span>
                          )}
                        </div>
                        <Button
                          onClick={requestSpecialDomain}
                          loading={requestingSpecial}
                          disabled={specialAvailability !== 'available'}
                          type="button"
                        >
                          Request
                        </Button>
                      </div>
                      {specialAvailability === 'taken' && (
                        <p className="text-[11px] text-[#737373]">That domain is already registered. Try a different name.</p>
                      )}
                      {specialAvailability === 'error' && (
                        <p className="text-[11px] text-amber-700">Could not check availability — please try again in a moment.</p>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ── Domain already submitted/active ── */}
            {store.customDomain && (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">
                      {store.customDomainRequestType === 'special' ? 'Requested domain (under review)' : 'Requested domain'}
                    </p>
                    <p className="font-mono font-bold text-[#0A0A0A]">{store.customDomain}</p>
                  </div>
                  {store.customDomainStatus !== 'active' && (
                    <button
                      type="button"
                      disabled={removingDomain}
                      onClick={removeDomain}
                      className="text-[11px] text-red-500 hover:underline disabled:opacity-50 shrink-0 mt-1"
                    >
                      {removingDomain ? 'Cancelling…' : 'Cancel'}
                    </button>
                  )}
                </div>

                {store.customDomainStatus === 'pending' && store.customDomainRequestType === 'special' && (
                  <div className="bg-amber-50 border border-amber-200 px-4 py-3 text-[11px] text-amber-800 leading-relaxed">
                    <strong>Under review.</strong> Our team will assess your .com/.ng request and get back to you. Additional costs may apply.
                  </div>
                )}
                {store.customDomainStatus === 'pending' && store.customDomainRequestType !== 'special' && (
                  <div className="bg-amber-50 border border-amber-200 px-4 py-3 text-[11px] text-amber-800 leading-relaxed">
                    <strong>Request received.</strong> Our team will set up your domain shortly — you don&apos;t need to do anything.
                  </div>
                )}
                {store.customDomainStatus === 'configuring' && (
                  <div className="bg-blue-50 border border-blue-200 px-4 py-3 text-[11px] text-blue-800 leading-relaxed">
                    <strong>Setup in progress.</strong> Your domain is being configured. You&apos;ll receive an email once it&apos;s live.
                  </div>
                )}
                {store.customDomainStatus === 'active' && (
                  <div className="bg-green-50 border border-green-200 px-4 py-3 text-[11px] text-green-800 leading-relaxed">
                    <strong>Live at </strong>
                    <a href={`https://${store.customDomain}`} target="_blank" rel="noopener noreferrer"
                      className="font-mono font-bold hover:underline">{store.customDomain}</a>
                  </div>
                )}
                {store.customDomainStatus === 'failed' && (
                  <div className="bg-red-50 border border-red-200 px-4 py-3 text-[11px] text-red-800 leading-relaxed">
                    <strong>Setup failed.</strong> Please contact support and we&apos;ll resolve this.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upgrade prompt for non-Premium */}
      {store && store.plan !== 'premium' && (
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-5 border-b border-[#E5E5E5] flex items-center gap-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA]">Custom Domain</p>
            <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 bg-[#7C3AED] text-white">Premium</span>
          </div>
          <div className="px-6 py-5 space-y-3">
            <p className="text-[11px] text-[#737373] leading-relaxed">
              Serve your store on your own domain like <span className="font-mono font-bold text-[#AAAAAA]">mystore.com</span>. Upgrade to Premium to unlock this.
            </p>
            <a href="/vendor/plan" className="inline-block text-[11px] font-bold text-white bg-[#7C3AED] px-4 py-2 hover:opacity-90 transition-opacity">
              Upgrade to Premium
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
