'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore, checkSlugAvailable } from '../../../lib/firestore';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../../../config/firebase';
import type { Store, DeliveryZone } from '../../../lib/types';
import { formatCurrency } from '../../../lib/firestore';
import { Input, Textarea } from '../../../components/Input';
import Button from '../../../components/Button';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../config/firebase';
import toast from 'react-hot-toast';
import Image from 'next/image';

interface PaystackBank { name: string; code: string; }

export default function VendorSettingsPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);

  const [storeForm, setStoreForm] = useState({
    name: '', description: '', contactEmail: '', contactPhone: '', whatsappNumber: '', address: '',
  });
  const [slugInput, setSlugInput]         = useState('');
  const [slugStatus, setSlugStatus]       = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [savingSlug, setSavingSlug]       = useState(false);
  const slugDebounceRef                   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [paymentForm, setPaymentForm] = useState({
    bankName: '', bankAccountNumber: '', bankAccountName: '',
    stripePublicKey: '', stripeSecretKey: '',
    paystackPublicKey: '', paystackSecretKey: '',
    enableOnlinePayments: false, enableBankTransfer: true,
  });

  // Paystack subaccount connect
  const [banks, setBanks]                     = useState<PaystackBank[]>([]);
  const [subBankCode, setSubBankCode]         = useState('');
  const [subAccountNo, setSubAccountNo]       = useState('');
  const [subAccountName, setSubAccountName]   = useState('');
  const [subResolving, setSubResolving]       = useState(false);
  const [subConnecting, setSubConnecting]     = useState(false);
  const [connectedCode, setConnectedCode]     = useState('');
  const resolveDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [deliveryZones, setDeliveryZones]         = useState<DeliveryZone[]>([]);
  const [defaultDeliveryFee, setDefaultDeliveryFee] = useState('');
  const [freeDeliveryAbove, setFreeDeliveryAbove]   = useState('');
  const [savingDelivery, setSavingDelivery]         = useState(false);
  // Add-zone form
  const [newZoneName, setNewZoneName]   = useState('');
  const [newZoneFee, setNewZoneFee]     = useState('');
  const [newZoneStates, setNewZoneStates] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) {
        setStoreForm({
          name: s.name,
          description: s.description,
          contactEmail: s.contactEmail,
          contactPhone: s.contactPhone ?? '',
          whatsappNumber: s.whatsappNumber ?? '',
          address: s.address ?? '',
        });
        setPaymentForm({
          bankName: s.bankName ?? '',
          bankAccountNumber: s.bankAccountNumber ?? '',
          bankAccountName: s.bankAccountName ?? '',
          stripePublicKey: s.stripePublicKey ?? '',
          stripeSecretKey: s.stripeSecretKey ?? '',
          paystackPublicKey: s.paystackPublicKey ?? '',
          paystackSecretKey: s.paystackSecretKey ?? '',
          enableOnlinePayments: s.enableOnlinePayments,
          enableBankTransfer: s.enableBankTransfer,
        });
        setDeliveryZones(s.deliveryZones ?? []);
        setDefaultDeliveryFee(s.defaultDeliveryFee !== undefined ? String(s.defaultDeliveryFee) : '');
        setFreeDeliveryAbove(s.freeDeliveryAbove !== undefined ? String(s.freeDeliveryAbove) : '');
        setSlugInput(s.slug);
        if (s.paystackSubaccountCode) setConnectedCode(s.paystackSubaccountCode);
      }
      setLoading(false);
    });
    // Fetch Nigerian banks list
    fetch('/api/paystack/banks')
      .then((r) => r.json())
      .then((d) => { if (d.banks) setBanks(d.banks); })
      .catch(() => {});
  }, [user]);

  async function saveStoreDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSaving(true);
    try {
      let logoUrl = store.logoUrl;
      let bannerUrl = store.bannerUrl;

      if (logoFile) {
        const r = ref(storage, `stores/${store.id}/logo`);
        await uploadBytes(r, logoFile);
        logoUrl = await getDownloadURL(r);
      }
      if (bannerFile) {
        const r = ref(storage, `stores/${store.id}/banner`);
        await uploadBytes(r, bannerFile);
        bannerUrl = await getDownloadURL(r);
      }

      await updateStore(store.id, { ...storeForm, logoUrl, bannerUrl });
      setStore((prev) => prev ? { ...prev, ...storeForm, logoUrl, bannerUrl } : null);
      toast.success('Store details saved');
    } catch {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function savePaymentConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSaving(true);
    try {
      await updateStore(store.id, paymentForm);
      setStore((prev) => prev ? { ...prev, ...paymentForm } : null);
      toast.success('Payment settings saved');
    } catch {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  }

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
      await updateStore(store.id, { slug: slugInput });
      setStore((prev) => prev ? { ...prev, slug: slugInput } : null);
      setSlugStatus('idle');
      toast.success('Store URL updated — share the new link with your customers');
    } catch {
      toast.error('Failed to update URL');
    } finally {
      setSavingSlug(false);
    }
  }

  function setS(field: string, value: string) {
    setStoreForm((p) => ({ ...p, [field]: value }));
  }
  function setP(field: string, value: string | boolean) {
    setPaymentForm((p) => ({ ...p, [field]: value }));
  }

  // Auto-resolve account name as vendor types the account number
  const resolveAccount = useCallback((accountNo: string, bankCode: string) => {
    if (resolveDebounce.current) clearTimeout(resolveDebounce.current);
    setSubAccountName('');
    if (accountNo.length < 10 || !bankCode) return;
    setSubResolving(true);
    resolveDebounce.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/paystack/subaccount?account_number=${accountNo}&bank_code=${bankCode}`);
        const data = await res.json();
        if (data.accountName) {
          setSubAccountName(data.accountName);
        } else {
          setSubAccountName('');
          if (accountNo.length === 10) toast.error(data.error ?? 'Account not found');
        }
      } catch {
        setSubAccountName('');
      } finally {
        setSubResolving(false);
      }
    }, 600);
  }, []);

  async function connectPaystack() {
    if (!store || !subBankCode || !subAccountNo || !subAccountName) {
      toast.error('Please select a bank, enter your account number, and wait for verification.');
      return;
    }
    setSubConnecting(true);
    try {
      // Step 1: Get subaccount code from Paystack (creates or reuses existing)
      const res = await fetch('/api/paystack/subaccount', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bankCode:      subBankCode,
          accountNumber: subAccountNo,
          businessName:  store.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? 'Connection failed'); return; }

      // Step 2: Save code to Firestore using the client SDK (no Admin SDK needed)
      await updateDoc(doc(db, 'stores', store.id), {
        paystackSubaccountCode: data.subaccountCode,
      });

      setConnectedCode(data.subaccountCode);
      setStore((prev) => prev ? { ...prev, paystackSubaccountCode: data.subaccountCode } : null);
      toast.success('Bank account connected! Online payments are now active.');
    } catch (err) {
      console.error('[connectPaystack]', err);
      toast.error('Connection failed. Please try again.');
    } finally {
      setSubConnecting(false);
    }
  }

  async function saveDeliverySettings(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSavingDelivery(true);
    try {
      const updates: Partial<Store> = {
        deliveryZones,
        ...(defaultDeliveryFee !== '' ? { defaultDeliveryFee: parseFloat(defaultDeliveryFee) } : {}),
        ...(freeDeliveryAbove !== '' ? { freeDeliveryAbove: parseFloat(freeDeliveryAbove) } : {}),
      };
      await updateStore(store.id, updates);
      setStore((prev) => prev ? { ...prev, ...updates } : null);
      toast.success('Delivery settings saved');
    } catch {
      toast.error('Failed to save delivery settings');
    } finally {
      setSavingDelivery(false);
    }
  }

  function addZone() {
    const name = newZoneName.trim();
    const fee  = parseFloat(newZoneFee);
    if (!name || isNaN(fee) || newZoneStates.length === 0) {
      toast.error('Enter a zone name, fee, and at least one state');
      return;
    }
    const zone: DeliveryZone = {
      id: Date.now().toString(),
      name,
      states: newZoneStates,
      fee,
    };
    setDeliveryZones((prev) => [...prev, zone]);
    setNewZoneName('');
    setNewZoneFee('');
    setNewZoneStates([]);
  }

  function removeZone(id: string) {
    setDeliveryZones((prev) => prev.filter((z) => z.id !== id));
  }

  function toggleState(state: string) {
    setNewZoneStates((prev) =>
      prev.includes(state) ? prev.filter((s) => s !== state) : [...prev, state]
    );
  }

  const allAssignedStates = deliveryZones.flatMap((z) => z.states);

  if (loading) {
    return <div className="text-sm text-[#737373]">Loading...</div>;
  }

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Store Settings</h2>
      </div>

      {/* Store Details */}
      <form onSubmit={saveStoreDetails} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Store Profile</p>
        </div>
        <div className="px-6 py-5 space-y-4">
          {/* Logo preview */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {store?.logoUrl ? (
              <div className="relative w-16 h-16 border border-[#E5E5E5] flex-shrink-0">
                <Image src={store.logoUrl} alt="Logo" fill className="object-cover" />
              </div>
            ) : (
              <div className="w-16 h-16 border border-[#E5E5E5] bg-[#F5F5F5] flex items-center justify-center flex-shrink-0">
                <span className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">Logo</span>
              </div>
            )}
            <div className="flex flex-col gap-1.5 flex-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Store Logo</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black file:mr-4 file:border-0 file:bg-black file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Banner Image</label>
            {store?.bannerUrl && (
              <div className="relative w-full h-24 border border-[#E5E5E5] mb-1">
                <Image src={store.bannerUrl} alt="Banner" fill className="object-cover" />
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)}
              className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black file:mr-4 file:border-0 file:bg-black file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
            />
          </div>

          <Input label="Store Name" required value={storeForm.name} onChange={(e) => setS('name', e.target.value)} />
          <Textarea label="Description" placeholder="Tell customers about your store..." value={storeForm.description} onChange={(e) => setS('description', e.target.value)} />
          <Input label="Contact Email" type="email" required value={storeForm.contactEmail} onChange={(e) => setS('contactEmail', e.target.value)} />
          <Input label="Contact Phone" value={storeForm.contactPhone} onChange={(e) => setS('contactPhone', e.target.value)} />
          <Input
            label="WhatsApp Number"
            type="tel"
            placeholder="+2348012345678"
            hint="Include country code. Customers will be able to message you directly."
            value={storeForm.whatsappNumber}
            onChange={(e) => setS('whatsappNumber', e.target.value)}
          />
          <Textarea label="Address" rows={2} value={storeForm.address} onChange={(e) => setS('address', e.target.value)} />
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={saving}>Save Store Details</Button>
        </div>
      </form>

      {/* Store URL / Slug */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Store URL</p>
        </div>
        <div className="px-6 py-5 space-y-3">
          <p className="text-[11px] text-[#737373] leading-relaxed">
            Your store is accessible at <span className="font-mono font-bold text-[#0A0A0A]">/store/{store?.slug}</span>.
            You can change the URL slug below — only lowercase letters, numbers, and hyphens.
          </p>
          <div className="flex gap-2 items-start">
            <div className="flex-1">
              <div className="flex items-center border border-[#E5E5E5] focus-within:border-black transition-colors bg-[#F5F5F5]">
                <span className="px-3 text-[11px] text-[#AAAAAA] border-r border-[#E5E5E5] py-3 whitespace-nowrap select-none">
                  /store/
                </span>
                <input
                  value={slugInput}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  placeholder="your-store-name"
                  className="flex-1 px-3 py-3 text-sm bg-transparent text-[#0A0A0A] focus:outline-none"
                />
                {slugStatus !== 'idle' && (
                  <span className="px-3 text-[11px] font-bold whitespace-nowrap">
                    {slugStatus === 'checking' && <span className="text-[#AAAAAA]">checking…</span>}
                    {slugStatus === 'available' && <span className="text-green-600">✓ available</span>}
                    {slugStatus === 'taken'     && <span className="text-red-500">✗ taken</span>}
                    {slugStatus === 'invalid'   && <span className="text-red-500">too short</span>}
                  </span>
                )}
              </div>
            </div>
            <Button
              onClick={saveSlug}
              loading={savingSlug}
              disabled={!slugInput || slugInput === store?.slug || slugStatus !== 'available'}
              type="button"
            >
              Save
            </Button>
          </div>
          {slugInput !== store?.slug && slugStatus === 'available' && (
            <p className="text-[11px] text-amber-600 leading-relaxed">
              Heads up: changing your URL will break any existing links you have shared. Update your links after saving.
            </p>
          )}
        </div>
      </div>

      {/* Payment Config */}
      <form onSubmit={savePaymentConfig} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Payment Configuration</p>
        </div>

        <div className="px-6 py-5 space-y-6">
          {/* Enable toggles */}
          <div className="space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Enabled Methods</p>
            {[
              { key: 'enableBankTransfer', label: 'Bank Transfer' },
              { key: 'enableOnlinePayments', label: 'Online Payments (Stripe / Paystack)' },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentForm[key as 'enableBankTransfer' | 'enableOnlinePayments']}
                  onChange={(e) => setP(key, e.target.checked)}
                  className="w-4 h-4 accent-black"
                />
                <span className="text-sm text-[#0A0A0A]">{label}</span>
              </label>
            ))}
          </div>

          {/* Bank transfer */}
          {paymentForm.enableBankTransfer && (
            <div className="space-y-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] border-t border-[#E5E5E5] pt-4">
                Bank Transfer Details
              </p>
              <Input label="Bank Name" placeholder="e.g. First Bank" value={paymentForm.bankName} onChange={(e) => setP('bankName', e.target.value)} />
              <Input label="Account Number" placeholder="0123456789" value={paymentForm.bankAccountNumber} onChange={(e) => setP('bankAccountNumber', e.target.value)} />
              <Input label="Account Name" placeholder="My Store Ltd." value={paymentForm.bankAccountName} onChange={(e) => setP('bankAccountName', e.target.value)} />
            </div>
          )}

          {/* Online payments — Paystack subaccount */}
          {paymentForm.enableOnlinePayments && (
            <div className="space-y-4 border-t border-[#E5E5E5] pt-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                  Connect Your Bank Account
                </p>
                <p className="text-[11px] text-[#737373] mt-1 leading-relaxed">
                  Customer payments go through Kuxtoma&apos;s Paystack account and are automatically settled to your bank. You only need your bank account — no Paystack account required.
                </p>
              </div>

              {/* Already connected */}
              {connectedCode && (
                <div className="flex items-center gap-3 border border-green-300 bg-green-50 px-4 py-3">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-green-700">Connected</p>
                    <p className="text-[11px] text-green-800 font-mono">{connectedCode}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConnectedCode('')}
                    className="text-[10px] font-bold uppercase tracking-widest text-green-700 hover:text-green-900"
                  >
                    Change
                  </button>
                </div>
              )}

              {/* Connect form — shown when not yet connected or changing */}
              {!connectedCode && (
                <div className="space-y-4">
                  {/* Bank selector */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Bank</label>
                    <select
                      value={subBankCode}
                      onChange={(e) => {
                        setSubBankCode(e.target.value);
                        setSubAccountName('');
                        resolveAccount(subAccountNo, e.target.value);
                      }}
                      className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                    >
                      <option value="">Select your bank</option>
                      {banks.map((b) => (
                        <option key={b.code} value={b.code}>{b.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Account number */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Account Number</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="0123456789"
                      value={subAccountNo}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, '');
                        setSubAccountNo(v);
                        setSubAccountName('');
                        resolveAccount(v, subBankCode);
                      }}
                      className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black font-mono tracking-wider"
                    />
                    {/* Live account name preview */}
                    {subResolving && (
                      <p className="text-[11px] text-[#AAAAAA] flex items-center gap-1.5">
                        <span className="w-3 h-3 border-2 border-[#AAAAAA] border-t-transparent rounded-full animate-spin inline-block" />
                        Verifying account…
                      </p>
                    )}
                    {subAccountName && !subResolving && (
                      <p className="text-[11px] text-green-700 font-bold flex items-center gap-1.5">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        {subAccountName}
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    onClick={connectPaystack}
                    loading={subConnecting}
                    disabled={!subAccountName || subResolving}
                  >
                    Connect Account
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={saving}>Save Payment Config</Button>
        </div>
      </form>

      {/* ── Delivery Zones ─────────────────────────────────────────────── */}
      <form onSubmit={saveDeliverySettings} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Delivery Fees by State</p>
          <p className="text-[11px] text-[#737373] mt-1">
            Define zones and fees per state — customers see the fee at checkout.
          </p>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Global controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Default Delivery Fee (₦)"
              type="number" min="0" step="1"
              placeholder="e.g. 3000 — for states not in any zone"
              hint="Leave blank to show 'Contact vendor' for unlisted states."
              value={defaultDeliveryFee}
              onChange={(e) => setDefaultDeliveryFee(e.target.value)}
            />
            <Input
              label="Free Delivery Above (₦) — optional"
              type="number" min="0" step="1"
              placeholder="e.g. 50000"
              hint="Orders above this amount get free delivery in all zones."
              value={freeDeliveryAbove}
              onChange={(e) => setFreeDeliveryAbove(e.target.value)}
            />
          </div>

          {/* Existing zones */}
          {deliveryZones.length > 0 && (
            <div className="space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
                Current Zones ({deliveryZones.length})
              </p>
              {deliveryZones.map((zone) => (
                <div key={zone.id} className="border border-[#E5E5E5] px-4 py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3 mb-1.5">
                      <p className="text-sm font-bold text-[#0A0A0A]">{zone.name}</p>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#737373] bg-[#F5F5F5] px-2 py-0.5">
                        {formatCurrency(zone.fee)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#737373] leading-relaxed">
                      {zone.states.join(', ')}
                    </p>
                  </div>
                  <button type="button" onClick={() => removeZone(zone.id)}
                    className="text-[#737373] hover:text-red-600 transition-colors flex-shrink-0 mt-0.5">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add new zone */}
          <div className="border border-[#E5E5E5] px-4 py-4 space-y-4 bg-[#F9F9F9]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Add Zone</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Zone Name"
                placeholder="e.g. Lagos, South West, Rest of Nigeria"
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
              />
              <Input
                label="Delivery Fee (₦)"
                type="number" min="0" step="1"
                placeholder="e.g. 1500"
                value={newZoneFee}
                onChange={(e) => setNewZoneFee(e.target.value)}
              />
            </div>

            {/* State picker */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] block mb-2">
                States in this Zone
                {newZoneStates.length > 0 && (
                  <span className="ml-2 text-[#737373] font-normal normal-case tracking-normal">
                    ({newZoneStates.length} selected)
                  </span>
                )}
              </label>
              <div className="border border-[#E5E5E5] bg-white p-3 max-h-40 overflow-y-auto">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {NIGERIAN_STATES.map((state) => {
                    const taken = allAssignedStates.includes(state);
                    const selected = newZoneStates.includes(state);
                    return (
                      <label key={state}
                        className={`flex items-center gap-2 cursor-pointer py-1 px-2 transition-colors ${
                          taken ? 'opacity-30 cursor-not-allowed' : 'hover:bg-[#F5F5F5]'
                        }`}>
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={taken}
                          onChange={() => !taken && toggleState(state)}
                          className="accent-black flex-shrink-0"
                        />
                        <span className="text-[11px] text-[#0A0A0A]">{state}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              {newZoneStates.length > 0 && (
                <p className="text-[10px] text-[#737373] mt-1.5">{newZoneStates.join(', ')}</p>
              )}
            </div>

            <button type="button" onClick={addZone}
              className="border border-[#0A0A0A] text-[#0A0A0A] px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black hover:text-white transition-colors">
              + Add Zone
            </button>
          </div>
        </div>

        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={savingDelivery}>Save Delivery Settings</Button>
        </div>
      </form>
    </div>
  );
}

// ─── Nigerian states list ─────────────────────────────────────────────────────

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue',
  'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT',
  'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi',
  'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo',
  'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];
