'use client';
import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore, checkSlugAvailable, checkSubdomainAvailable } from '../../../../lib/firestore';
import type { Store } from '../../../../lib/types';
import Button from '../../../../components/Button';
import toast from 'react-hot-toast';
import { useSubscriptions } from '../../../../lib/useSubscriptions';
import { planAllows } from '../../../../lib/planAccess';
import SettingsNav from '../_components/SettingsNav';

export default function SettingsUrlPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const subscriptionsOn = useSubscriptions();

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
      toast.success(`Subdomain set, ${val}.kuxtoma.com`);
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
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
        body:    JSON.stringify({ storeId: store.id, vendorId: user.uid, domain, requestType: 'standard' }),
      });
      const json = await res.json() as { success?: boolean; domain?: string; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Failed to submit request'); return; }
      setStore((prev) => prev ? { ...prev, customDomain: json.domain, customDomainStatus: 'pending', customDomainRequestType: 'standard' } : null);
      toast.success('Domain requested, our team will set it up for you');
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
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
        body:    JSON.stringify({ storeId: store.id, vendorId: user.uid, domain: specialDomainInput.trim(), requestType: 'special' }),
      });
      const json = await res.json() as { success?: boolean; domain?: string; error?: string };
      if (!res.ok || !json.success) { toast.error(json.error ?? 'Failed to submit request'); return; }
      setStore((prev) => prev ? { ...prev, customDomain: json.domain, customDomainStatus: 'pending', customDomainRequestType: 'special' } : null);
      toast.success('Request submitted, our team will review and get back to you');
    } catch { toast.error('Request failed'); } finally { setRequestingSpecial(false); }
  }

  async function removeDomain() {
    if (!store || !user) return;
    setRemovingDomain(true);
    try {
      const res = await fetch('/api/domain/remove', {
        method:  'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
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

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  const domainStatusBadge = (s: Store['customDomainStatus']) => {
    if (s === 'active')  return <span className="field-label rounded-full bg-success-strong px-2.5 py-0.5 text-page">Active</span>;
    if (s === 'pending') return <span className="field-label rounded-full bg-warning-strong px-2.5 py-0.5 text-page">Pending DNS</span>;
    if (s === 'failed')  return <span className="field-label rounded-full bg-danger-strong px-2.5 py-0.5 text-page">Failed</span>;
    return null;
  };

  return (
    <div className="space-y-4 w-full">
      <div>
        <h1 className="kd-title">Store URL</h1>
      </div>
      <SettingsNav />

      {/* Slug */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-6 py-5">
          <p className="field-label text-ink">Store URL</p>
        </div>
        <div className="space-y-3 px-6 py-5">
          <p className="text-[0.8125rem] leading-relaxed text-muted">
            Your store is accessible at <span className="font-mono font-bold text-ink">/{store?.slug}</span>. Only lowercase letters, numbers, and hyphens.
          </p>
          <div className="space-y-3">
            <div className="flex items-center rounded-ui border border-hairline bg-soft transition-colors focus-within:border-ink">
              <span className="select-none whitespace-nowrap border-r border-hairline px-3 py-3 text-[0.8125rem] text-muted">/</span>
              <input value={slugInput} onChange={(e) => handleSlugChange(e.target.value)} placeholder="your-store-name"
                className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-ink focus:outline-none" />
              {slugStatus !== 'idle' && (
                <span className="whitespace-nowrap px-3 text-[0.8125rem] font-medium">
                  {slugStatus === 'checking'  && <span className="text-muted">checking</span>}
                  {slugStatus === 'available' && <span className="text-success-strong">✓ available</span>}
                  {slugStatus === 'taken'     && <span className="text-danger-strong">✗ taken</span>}
                  {slugStatus === 'invalid'   && <span className="text-danger-strong">too short</span>}
                </span>
              )}
            </div>
            <Button onClick={saveSlug} loading={savingSlug} disabled={!slugInput || slugInput === store?.slug || slugStatus !== 'available'} type="button">Save</Button>
          </div>
          {slugInput !== store?.slug && slugStatus === 'available' && (
            <p className="text-[0.8125rem] leading-relaxed text-warning-strong">Heads up: changing your URL will break any existing links you have shared.</p>
          )}
        </div>
      </div>

      {/* Subdomain — Growth/Premium only */}
      {store && planAllows(store.plan, 'subdomain', subscriptionsOn) && (
        <div id="subdomain" className="scroll-mt-6 rounded-ui border border-hairline bg-page">
          <div className="flex items-center gap-3 border-b border-hairline px-6 py-5">
            <p className="field-label text-ink">Custom Subdomain</p>
            {subscriptionsOn && <span className="field-label rounded-full bg-ink px-2.5 py-0.5 text-page">Growth</span>}
          </div>
          <div className="space-y-3 px-6 py-5">
            <p className="text-[0.8125rem] leading-relaxed text-muted">
              Set a subdomain so customers can access your store at <span className="font-mono font-bold text-ink">[your-name].kuxtoma.com</span>.
            </p>
            <div className="flex flex-col items-start gap-3 sm:flex-row">
              <div className="w-full sm:flex-1">
                <div className="flex items-center rounded-ui border border-hairline bg-soft transition-colors focus-within:border-ink">
                  <input value={subdomainInput} onChange={(e) => handleSubdomainChange(e.target.value)} placeholder="mystore"
                    className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-ink focus:outline-none" />
                  <span className="select-none whitespace-nowrap border-l border-hairline px-3 py-3 text-[0.8125rem] text-muted">.kuxtoma.com</span>
                  {subdomainStatus !== 'idle' && (
                    <span className="whitespace-nowrap px-3 text-[0.8125rem] font-medium">
                      {subdomainStatus === 'checking'  && <span className="text-muted">checking</span>}
                      {subdomainStatus === 'available' && <span className="text-success-strong">✓ available</span>}
                      {subdomainStatus === 'taken'     && <span className="text-danger-strong">✗ taken</span>}
                      {subdomainStatus === 'invalid'   && <span className="text-danger-strong">too short</span>}
                    </span>
                  )}
                </div>
              </div>
              <Button onClick={saveSubdomain} loading={savingSubdomain}
                disabled={subdomainInput === (store?.subdomain ?? '') || (!!subdomainInput && subdomainStatus !== 'available')} type="button">Save</Button>
            </div>
            {store.subdomain && (
              <p className="text-[0.8125rem] text-muted">
                Active: <span className="font-mono font-bold text-ink">{store.subdomain}.kuxtoma.com</span>{' · '}
                <button type="button" className="text-danger-strong hover:underline"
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
      {store && planAllows(store.plan, 'customDomain', subscriptionsOn) && (
        <div id="custom-domain" className="scroll-mt-6 rounded-ui border border-hairline bg-page">
          <div className="flex items-center gap-3 border-b border-hairline px-6 py-5">
            <p className="field-label text-ink">Custom Domain</p>
            {subscriptionsOn && <span className="field-label rounded-full bg-[#5A5BE0] px-2.5 py-0.5 text-white">Premium</span>}
            {store.customDomainStatus && domainStatusBadge(store.customDomainStatus)}
          </div>
          <div className="space-y-5 px-6 py-5">

            {/* ── No domain yet ── */}
            {!store.customDomain && (
              <>
                {/* Standard: .store / .shop */}
                <div className="space-y-3">
                  <div>
                    <p className="field-label mb-1 text-ink">Choose your store name</p>
                    <p className="text-[0.8125rem] text-muted">Included with your Premium plan, pick a <span className="font-mono font-bold text-ink">.store</span> or <span className="font-mono font-bold text-ink">.shop</span> domain at no extra cost.</p>
                  </div>

                  <div className="flex items-center rounded-ui border border-hairline bg-soft transition-colors focus-within:border-ink">
                    <input
                      value={nameInput}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder="mystorename"
                      className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-ink focus:outline-none"
                    />
                    {Object.keys(tldStatus).length > 0 && tldStatus['.store'] === 'checking' && (
                      <span className="px-3 text-[0.75rem] text-muted">checking</span>
                    )}
                  </div>

                  {/* TLD option cards */}
                  {nameInput && Object.keys(tldStatus).length > 0 && tldStatus['.store'] !== 'checking' && (
                    <>
                      {(tldStatus['.store'] === 'error' || tldStatus['.shop'] === 'error') && (
                        <p className="rounded-ui border border-warning/30 bg-warning/10 px-3 py-2 text-[0.8125rem] text-warning-strong">
                          Could not check availability, please try again in a moment.
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-3">
                        {['.store', '.shop'].map((tld) => {
                          const s = tldStatus[tld];
                          const isAvailable = s === 'available';
                          const isSelected  = selectedTld === tld;
                          const labelText = s === 'available' ? 'Available' : s === 'in_use' ? 'In use' : s === 'error' ? 'Try again' : 'Taken';
                          const labelColor = isSelected ? 'text-page/70' : isAvailable ? 'text-success-strong' : s === 'error' ? 'text-warning-strong' : 'text-danger';
                          return (
                            <button
                              key={tld}
                              type="button"
                              disabled={!isAvailable}
                              onClick={() => setSelectedTld(isSelected ? null : tld)}
                              className={`flex items-center justify-between rounded-ui border px-4 py-3 text-left transition-colors
                                ${isSelected ? 'border-ink bg-ink text-page' : ''}
                                ${isAvailable && !isSelected ? 'cursor-pointer border-hairline bg-page hover:border-ink' : ''}
                                ${!isAvailable ? 'cursor-not-allowed border-hairline bg-soft opacity-50' : ''}
                              `}
                            >
                              <span className={`font-mono text-sm font-bold ${isSelected ? 'text-page' : 'text-ink'}`}>
                                {nameInput}{tld}
                              </span>
                              <span className={`text-[0.6875rem] font-medium ${labelColor}`}>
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
                <div className="border-t border-hairline" />

                {/* Special: .com / .ng */}
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowSpecial((v) => !v)}
                    className="flex items-center gap-2 text-[0.8125rem] font-medium text-muted transition-colors hover:text-ink"
                  >
                    <span>{showSpecial ? '▾' : '▸'}</span>
                    Want a .com or .ng domain instead?
                  </button>

                  {showSpecial && (
                    <div className="space-y-3 border-l-2 border-hairline pl-4">
                      <p className="text-[0.8125rem] leading-relaxed text-muted">
                        .com and .ng domains are not included by default but you can request one. Our team will review and contact you, additional costs may apply.
                      </p>
                      <div className="flex gap-2">
                        <div className="flex flex-1 items-center rounded-ui border border-hairline bg-soft transition-colors focus-within:border-ink">
                          <input
                            value={specialDomainInput}
                            onChange={(e) => handleSpecialDomainChange(e.target.value)}
                            placeholder="mystore.com"
                            className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-ink focus:outline-none"
                          />
                          {specialAvailability !== 'idle' && (
                            <span className="whitespace-nowrap px-3 text-[0.8125rem] font-medium">
                              {specialAvailability === 'checking'  && <span className="text-muted">checking</span>}
                              {specialAvailability === 'available' && <span className="text-success-strong">✓ available</span>}
                              {specialAvailability === 'taken'     && <span className="text-danger-strong">✗ taken</span>}
                              {specialAvailability === 'in_use'    && <span className="text-danger-strong">✗ in use</span>}
                              {specialAvailability === 'invalid'   && <span className="text-danger-strong">invalid</span>}
                              {specialAvailability === 'error'     && <span className="text-warning-strong">try again</span>}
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
                        <p className="text-[0.8125rem] text-muted">That domain is already registered. Try a different name.</p>
                      )}
                      {specialAvailability === 'error' && (
                        <p className="text-[0.8125rem] text-warning-strong">Could not check availability, please try again in a moment.</p>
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
                    <p className="field-label mb-1">
                      {store.customDomainRequestType === 'special' ? 'Requested domain (under review)' : 'Requested domain'}
                    </p>
                    <p className="font-mono font-bold text-ink">{store.customDomain}</p>
                  </div>
                  {store.customDomainStatus !== 'active' && (
                    <button
                      type="button"
                      disabled={removingDomain}
                      onClick={removeDomain}
                      className="mt-1 shrink-0 text-[0.8125rem] text-danger-strong hover:underline disabled:opacity-50"
                    >
                      {removingDomain ? 'Cancelling' : 'Cancel'}
                    </button>
                  )}
                </div>

                {store.customDomainStatus === 'pending' && store.customDomainRequestType === 'special' && (
                  <div className="rounded-ui border border-warning/30 bg-warning/10 px-4 py-3 text-[0.8125rem] leading-relaxed text-warning-strong">
                    <strong>Under review.</strong> Our team will assess your .com/.ng request and get back to you. Additional costs may apply.
                  </div>
                )}
                {store.customDomainStatus === 'pending' && store.customDomainRequestType !== 'special' && (
                  <div className="rounded-ui border border-warning/30 bg-warning/10 px-4 py-3 text-[0.8125rem] leading-relaxed text-warning-strong">
                    <strong>Request received.</strong> Our team will set up your domain shortly, you don&apos;t need to do anything.
                  </div>
                )}
                {store.customDomainStatus === 'configuring' && (
                  <div className="rounded-ui border border-accent/30 bg-accent/10 px-4 py-3 text-[0.8125rem] leading-relaxed text-accent-strong">
                    <strong>Setup in progress.</strong> Your domain is being configured. You&apos;ll receive an email once it&apos;s live.
                  </div>
                )}
                {store.customDomainStatus === 'active' && (
                  <div className="rounded-ui border border-success/30 bg-success/10 px-4 py-3 text-[0.8125rem] leading-relaxed text-success-strong">
                    <strong>Live at </strong>
                    <a href={`https://${store.customDomain}`} target="_blank" rel="noopener noreferrer"
                      className="font-mono font-bold hover:underline">{store.customDomain}</a>
                  </div>
                )}
                {store.customDomainStatus === 'failed' && (
                  <div className="rounded-ui border border-danger/30 bg-danger/10 px-4 py-3 text-[0.8125rem] leading-relaxed text-danger-strong">
                    <strong>Setup failed.</strong> Please contact support and we&apos;ll resolve this.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upgrade prompt for non-Premium */}
      {store && subscriptionsOn && !planAllows(store.plan, 'customDomain', subscriptionsOn) && (
        <div className="rounded-ui border border-hairline bg-page">
          <div className="flex items-center gap-3 border-b border-hairline px-6 py-5">
            <p className="field-label">Custom Domain</p>
            <span className="field-label rounded-full bg-[#5A5BE0] px-2.5 py-0.5 text-white">Premium</span>
          </div>
          <div className="px-6 py-5">
            <p className="text-[0.8125rem] leading-relaxed text-muted">
              Serve your store on your own domain like <span className="font-mono font-bold text-muted">mystore.com</span>. Upgrade to Premium to unlock this.
            </p>
          </div>
          <div className="border-t border-hairline px-6 py-4">
            <a href="/vendor/plan" className="btn btn-primary btn-md">
              <span className="btn-label">Upgrade to Premium</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
