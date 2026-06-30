'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore, checkSlugAvailable, checkSubdomainAvailable, getCategories, getProductsForStore } from '../../../lib/firestore';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../../../config/firebase';
import type { Store, DeliveryZone, PromoBanner, StoreSection, Category, Product } from '../../../lib/types';
import { formatCurrency } from '../../../lib/firestore';
import { Input, Textarea } from '../../../components/Input';
import Button from '../../../components/Button';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../../../../config/firebase';
import toast from 'react-hot-toast';
import Image from 'next/image';

interface PaystackBank { name: string; code: string; }

function BannerLinkEditor({ productId, customUrl, products, onProductChange, onUrlChange }: {
  productId: string;
  customUrl: string;
  products: Product[];
  onProductChange: (v: string) => void;
  onUrlChange: (v: string) => void;
}) {
  return (
    <div className="px-3 py-2.5 bg-[#F9F9F9] space-y-2 border-t border-[#E5E5E5]">
      <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">Link when clicked (optional)</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Select product</label>
          <select
            value={productId}
            onChange={(e) => onProductChange(e.target.value)}
            className="border border-[#E5E5E5] px-2 py-2 text-[11px] bg-white focus:outline-none focus:border-black"
          >
            <option value="">— No product link —</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Or custom URL</label>
          <input
            type="url"
            placeholder="https://..."
            value={customUrl}
            onChange={(e) => onUrlChange(e.target.value)}
            className="border border-[#E5E5E5] px-2 py-2 text-[11px] bg-white focus:outline-none focus:border-black"
          />
        </div>
      </div>
      {(productId || customUrl) && (
        <p className="text-[10px] text-green-700 flex items-center gap-1">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          Linked — customers will be taken to this destination when they tap the banner
        </p>
      )}
    </div>
  );
}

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
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementColor, setAnnouncementColor] = useState<Store['announcementColor']>('black');
  const [promoBanners, setPromoBanners] = useState<PromoBanner[]>([]);
  const [newBannerFiles, setNewBannerFiles] = useState<{ file: File; shape: 'rectangular' | 'square'; preview: string; productId: string; customUrl: string }[]>([]);
  const [savingPromos, setSavingPromos] = useState(false);
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  // link overrides for already-saved banners: { [bannerId]: { productId, customUrl } }
  const [bannerLinks, setBannerLinks] = useState<Record<string, { productId: string; customUrl: string }>>({});
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [savingSections, setSavingSections] = useState(false);
  const [newSection, setNewSection] = useState<{ title: string; type: StoreSection['type']; category: string; limit: string }>({ title: '', type: 'new_arrivals', category: '', limit: '8' });
  const [categories, setCategories] = useState<Category[]>([]);
  const [socialLinks, setSocialLinks] = useState({ instagram: '', tiktok: '', facebook: '', twitter: '', youtube: '' });
  const [savingSocial, setSavingSocial] = useState(false);
  const [slugInput, setSlugInput]         = useState('');
  const [slugStatus, setSlugStatus]       = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [savingSlug, setSavingSlug]       = useState(false);
  const slugDebounceRef                   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [subdomainInput, setSubdomainInput]   = useState('');
  const [subdomainStatus, setSubdomainStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [savingSubdomain, setSavingSubdomain] = useState(false);
  const subdomainDebounceRef                  = useRef<ReturnType<typeof setTimeout> | null>(null);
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
        setSubdomainInput(s.subdomain ?? '');
        if (s.paystackSubaccountCode) setConnectedCode(s.paystackSubaccountCode);
        setAnnouncementText(s.announcementText ?? '');
        setAnnouncementColor(s.announcementColor ?? 'black');
        setPromoBanners(s.promoBanners ?? []);
        setSections(s.sections ?? []);
        setSocialLinks({
          instagram: s.socialLinks?.instagram ?? '',
          tiktok:    s.socialLinks?.tiktok    ?? '',
          facebook:  s.socialLinks?.facebook  ?? '',
          twitter:   s.socialLinks?.twitter   ?? '',
          youtube:   s.socialLinks?.youtube   ?? '',
        });
        getCategories(s.id).then(setCategories).catch(() => {});
        getProductsForStore(s.id).then((p) => setStoreProducts(p.filter((x) => x.isActive))).catch(() => {});
        // initialise link state for already-saved banners
        const links: Record<string, { productId: string; customUrl: string }> = {};
        (s.promoBanners ?? []).forEach((b) => {
          if (b.link) {
            const productMatch = b.link.match(/\/product\/([^/?]+)/);
            if (productMatch) {
              links[b.id] = { productId: productMatch[1], customUrl: '' };
            } else {
              links[b.id] = { productId: '', customUrl: b.link };
            }
          } else {
            links[b.id] = { productId: '', customUrl: '' };
          }
        });
        setBannerLinks(links);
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
      // Re-verify at save time — another vendor may have taken the slug between
      // the debounced check and now.
      const stillAvailable = await checkSlugAvailable(slugInput, store.id);
      if (!stillAvailable) {
        setSlugStatus('taken');
        toast.error('This slug was just taken. Please choose another.');
        return;
      }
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
    // Clearing subdomain — always allowed
    if (!val) {
      setSavingSubdomain(true);
      try {
        await updateStore(store.id, { subdomain: undefined });
        setStore((prev) => prev ? { ...prev, subdomain: undefined } : null);
        setSubdomainStatus('idle');
        toast.success('Custom subdomain removed');
      } catch { toast.error('Failed to save'); }
      finally { setSavingSubdomain(false); }
      return;
    }
    if (subdomainStatus !== 'available') { toast.error('Choose an available subdomain first'); return; }
    setSavingSubdomain(true);
    try {
      // Re-verify at save time — another vendor may have taken the subdomain since the check.
      const stillAvailable = await checkSubdomainAvailable(val, store.id);
      if (!stillAvailable) {
        setSubdomainStatus('taken');
        toast.error('This subdomain was just taken. Please choose another.');
        return;
      }
      await updateStore(store.id, { subdomain: val });
      setStore((prev) => prev ? { ...prev, subdomain: val } : null);
      setSubdomainStatus('idle');
      toast.success(`Subdomain set — ${val}.kuxtoma.com will route to your store once DNS is configured`);
    } catch { toast.error('Failed to save'); }
    finally { setSavingSubdomain(false); }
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

  async function saveSocialLinks(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSavingSocial(true);
    try {
      const cleaned = Object.fromEntries(
        Object.entries(socialLinks).filter(([, v]) => v.trim())
      );
      await updateStore(store.id, { socialLinks: Object.keys(cleaned).length ? cleaned : undefined });
      toast.success('Social links saved');
    } catch {
      toast.error('Failed to save');
    } finally {
      setSavingSocial(false);
    }
  }

  async function saveSectionsConfig() {
    if (!store) return;
    setSavingSections(true);
    try {
      await updateStore(store.id, { sections });
      toast.success('Sections saved');
    } catch {
      toast.error('Failed to save sections');
    } finally {
      setSavingSections(false);
    }
  }

  function addSection() {
    const title = newSection.title.trim();
    if (!title) { toast.error('Enter a section title'); return; }
    if (newSection.type === 'category' && !newSection.category) { toast.error('Select a category'); return; }
    if (sections.some((s) => s.type === newSection.type && s.type !== 'category')) {
      toast.error('A section of this type already exists');
      return;
    }
    const s: StoreSection = {
      id: Date.now().toString(),
      title,
      type: newSection.type,
      ...(newSection.type === 'category' ? { category: newSection.category } : {}),
      limit: parseInt(newSection.limit, 10) || 8,
    };
    setSections((prev) => [...prev, s]);
    setNewSection({ title: '', type: 'new_arrivals', category: '', limit: '8' });
  }

  function moveSection(index: number, dir: -1 | 1) {
    setSections((prev) => {
      const next = [...prev];
      const swap = index + dir;
      if (swap < 0 || swap >= next.length) return prev;
      [next[index], next[swap]] = [next[swap], next[index]];
      return next;
    });
  }

  async function removeSection(id: string) {
    setSections((prev) => prev.filter((s) => s.id !== id));
  }

  async function savePromotions(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSavingPromos(true);
    try {
      // Apply any link edits to already-saved banners
      let uploaded: PromoBanner[] = promoBanners.map((b) => {
        const edit = bannerLinks[b.id];
        const link = edit ? computeLink(edit.productId, edit.customUrl) : b.link;
        return link ? { ...b, link } : { id: b.id, url: b.url, shape: b.shape };
      });
      // Upload new banners
      for (const { file, shape, preview, productId, customUrl } of newBannerFiles) {
        const r = ref(storage, `stores/${store.id}/promo-banners/${Date.now()}-${file.name}`);
        await uploadBytes(r, file);
        const url = await getDownloadURL(r);
        const link = computeLink(productId, customUrl);
        uploaded = [...uploaded, { id: Date.now().toString() + Math.random(), url, shape, ...(link ? { link } : {}) }];
        URL.revokeObjectURL(preview);
      }
      await updateStore(store.id, {
        announcementText: announcementText.trim() || undefined,
        announcementColor,
        promoBanners: uploaded,
      });
      setPromoBanners(uploaded);
      setNewBannerFiles([]);
      setStore((prev) => prev ? { ...prev, announcementText: announcementText.trim() || undefined, announcementColor, promoBanners: uploaded } : null);
      toast.success('Promotions saved');
    } catch {
      toast.error('Failed to save promotions');
    } finally {
      setSavingPromos(false);
    }
  }

  async function deleteBanner(banner: PromoBanner) {
    if (!store) return;
    try {
      const updated = promoBanners.filter((b) => b.id !== banner.id);
      await updateStore(store.id, { promoBanners: updated });
      setPromoBanners(updated);
      deleteObject(ref(storage, banner.url)).catch(() => {});
      toast.success('Banner removed');
    } catch {
      toast.error('Failed to remove banner');
    }
  }

  function addBannerFile(file: File, shape: 'rectangular' | 'square') {
    const preview = URL.createObjectURL(file);
    setNewBannerFiles((prev) => [...prev, { file, shape, preview, productId: '', customUrl: '' }]);
  }

  function computeLink(productId: string, customUrl: string): string | undefined {
    if (productId) return `/store/${store!.slug}/product/${productId}`;
    if (customUrl.trim()) return customUrl.trim();
    return undefined;
  }

  function removeNewBanner(index: number) {
    setNewBannerFiles((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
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
                className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-accent file:mr-4 file:border-0 file:bg-accent file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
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
              className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-accent file:mr-4 file:border-0 file:bg-accent file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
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

      {/* ── Social Links ───────────────────────────────────────────────── */}
      <form onSubmit={saveSocialLinks} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Social Media Links</p>
          <p className="text-[11px] text-[#737373] mt-1">Shown as icons in your store footer.</p>
        </div>
        <div className="px-6 py-5 space-y-3">
          {([
            { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourstore' },
            { key: 'tiktok',    label: 'TikTok',    placeholder: 'https://tiktok.com/@yourstore' },
            { key: 'facebook',  label: 'Facebook',  placeholder: 'https://facebook.com/yourstore' },
            { key: 'twitter',   label: 'Twitter / X', placeholder: 'https://twitter.com/yourstore' },
            { key: 'youtube',   label: 'YouTube',   placeholder: 'https://youtube.com/@yourstore' },
          ] as { key: keyof typeof socialLinks; label: string; placeholder: string }[]).map(({ key, label, placeholder }) => (
            <div key={key} className="flex items-center gap-3">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373] w-24 flex-shrink-0">{label}</label>
              <input
                type="url"
                placeholder={placeholder}
                value={socialLinks[key]}
                onChange={(e) => setSocialLinks((p) => ({ ...p, [key]: e.target.value }))}
                className="flex-1 border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
              />
            </div>
          ))}
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={savingSocial}>Save Social Links</Button>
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

      {/* Custom Subdomain — Growth / Premium only */}
      {store && ['growth', 'premium'].includes(store.plan ?? '') && (
        <div id="subdomain" className="border border-[#E5E5E5] bg-white scroll-mt-6">
          <div className="px-6 py-5 border-b border-[#E5E5E5] flex items-center gap-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Custom Subdomain</p>
            <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 bg-[#0A0A0A] text-white">Growth</span>
          </div>
          <div className="px-6 py-5 space-y-3">
            <p className="text-[11px] text-[#737373] leading-relaxed">
              Set a subdomain so customers can access your store at <span className="font-mono font-bold text-[#0A0A0A]">[your-name].kuxtoma.com</span>.
              Only lowercase letters, numbers, and hyphens.
            </p>
            <div className="flex gap-2 items-start">
              <div className="flex-1">
                <div className="flex items-center border border-[#E5E5E5] focus-within:border-black transition-colors bg-[#F5F5F5]">
                  <input
                    value={subdomainInput}
                    onChange={(e) => handleSubdomainChange(e.target.value)}
                    placeholder="mystore"
                    className="flex-1 px-3 py-3 text-sm bg-transparent text-[#0A0A0A] focus:outline-none"
                  />
                  <span className="px-3 text-[11px] text-[#AAAAAA] border-l border-[#E5E5E5] py-3 whitespace-nowrap select-none">
                    .kuxtoma.com
                  </span>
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
              <Button
                onClick={saveSubdomain}
                loading={savingSubdomain}
                disabled={subdomainInput === (store?.subdomain ?? '') || (!!subdomainInput && subdomainStatus !== 'available')}
                type="button"
              >
                Save
              </Button>
            </div>
            {store.subdomain && (
              <p className="text-[11px] text-[#737373]">
                Active: <span className="font-mono font-bold text-[#0A0A0A]">{store.subdomain}.kuxtoma.com</span>
                {' — '}
                <button
                  type="button"
                  className="text-red-500 hover:underline"
                  onClick={async () => {
                    setSavingSubdomain(true);
                    try {
                      await updateStore(store.id, { subdomain: undefined });
                      setStore((prev) => prev ? { ...prev, subdomain: undefined } : null);
                      setSubdomainInput('');
                      setSubdomainStatus('idle');
                      toast.success('Custom subdomain removed');
                    } catch { toast.error('Failed to remove'); }
                    finally { setSavingSubdomain(false); }
                  }}
                >
                  Remove
                </button>
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── Promotions ─────────────────────────────────────────────────── */}
      <form onSubmit={savePromotions} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Promotions</p>
          <p className="text-[11px] text-[#737373] mt-1">
            Announcement bar and image banners shown on your storefront.
          </p>
        </div>
        <div className="px-6 py-5 space-y-6">

          {/* Announcement bar */}
          <div className="space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Announcement Bar</p>
            <input
              type="text"
              maxLength={120}
              placeholder='e.g. "Free delivery this week on all orders! 🎉"'
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black"
            />
            {/* Color swatches */}
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mr-1">Colour</p>
              {([
                { key: 'black', bg: 'bg-[#0A0A0A]', label: 'Black' },
                { key: 'red',   bg: 'bg-red-600',   label: 'Red' },
                { key: 'green', bg: 'bg-green-600',  label: 'Green' },
                { key: 'amber', bg: 'bg-amber-500',  label: 'Amber' },
                { key: 'blue',  bg: 'bg-blue-600',   label: 'Blue' },
              ] as { key: Store['announcementColor']; bg: string; label: string }[]).map(({ key, bg, label }) => (
                <button
                  key={key}
                  type="button"
                  title={label}
                  onClick={() => setAnnouncementColor(key)}
                  className={`w-7 h-7 ${bg} transition-all ${announcementColor === key ? 'ring-2 ring-offset-2 ring-black' : 'opacity-60 hover:opacity-100'}`}
                />
              ))}
            </div>
            {/* Live preview */}
            {announcementText.trim() && (
              <div className={`px-4 py-2.5 text-center text-[12px] font-medium ${
                announcementColor === 'black' ? 'bg-[#0A0A0A] text-white' :
                announcementColor === 'red'   ? 'bg-red-600 text-white' :
                announcementColor === 'green' ? 'bg-green-600 text-white' :
                announcementColor === 'amber' ? 'bg-amber-500 text-black' :
                'bg-blue-600 text-white'
              }`}>
                {announcementText}
              </div>
            )}
          </div>

          {/* Promo banners */}
          <div className="space-y-3 border-t border-[#E5E5E5] pt-5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Image Banners</p>
            <p className="text-[11px] text-[#737373] leading-relaxed">
              Add promotional images to your storefront. Rectangular banners display full-width; square banners appear in a grid.
            </p>

            {/* Upload buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              {(['rectangular', 'square'] as const).map((shape) => (
                <label key={shape} className="flex-1 flex items-center justify-center gap-2 border border-dashed border-[#CCCCCC] hover:border-black bg-[#F9F9F9] hover:bg-white py-3 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-all cursor-pointer">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                  {shape === 'rectangular' ? 'Add Rectangular' : 'Add Square'}
                  <input
                    type="file" accept="image/*" className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) addBannerFile(f, shape); e.target.value = ''; }}
                  />
                </label>
              ))}
            </div>

            {/* Staged new banners */}
            {newBannerFiles.length > 0 && (
              <div className="space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
                  Staged — will upload on save
                </p>
                {newBannerFiles.map(({ preview, shape, productId, customUrl }, i) => (
                  <div key={i} className="border border-dashed border-[#AAAAAA]">
                    <div className={`relative overflow-hidden ${shape === 'square' ? 'aspect-square' : 'aspect-[4/1]'}`}>
                      <Image src={preview} alt="" fill className="object-cover opacity-80" />
                      <span className="absolute top-1 left-1 bg-black/60 text-white text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5">
                        {shape === 'square' ? '1:1' : 'Wide'} · New
                      </span>
                      <button type="button" onClick={() => removeNewBanner(i)}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/70 hover:bg-red-600 text-white flex items-center justify-center text-xs">×</button>
                    </div>
                    <BannerLinkEditor
                      productId={productId}
                      customUrl={customUrl}
                      products={storeProducts}
                      onProductChange={(v) => setNewBannerFiles((prev) => prev.map((f, j) => j === i ? { ...f, productId: v, customUrl: '' } : f))}
                      onUrlChange={(v) => setNewBannerFiles((prev) => prev.map((f, j) => j === i ? { ...f, customUrl: v, productId: '' } : f))}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Existing saved banners */}
            {promoBanners.length > 0 && (
              <div className="space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Saved Banners</p>
                {promoBanners.map((b) => {
                  const edit = bannerLinks[b.id] ?? { productId: '', customUrl: '' };
                  return (
                    <div key={b.id} className="border border-[#E5E5E5]">
                      <div className={`relative overflow-hidden group ${b.shape === 'square' ? 'aspect-square' : 'aspect-[4/1]'}`}>
                        <Image src={b.url} alt="" fill className="object-cover" />
                        <span className="absolute top-1 left-1 bg-black/50 text-white text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5">
                          {b.shape === 'square' ? '1:1' : 'Wide'}
                        </span>
                        <button type="button" onClick={() => deleteBanner(b)}
                          className="absolute top-1 right-1 w-5 h-5 bg-black/70 hover:bg-red-600 text-white flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity">×</button>
                      </div>
                      <BannerLinkEditor
                        productId={edit.productId}
                        customUrl={edit.customUrl}
                        products={storeProducts}
                        onProductChange={(v) => setBannerLinks((prev) => ({ ...prev, [b.id]: { productId: v, customUrl: '' } }))}
                        onUrlChange={(v) => setBannerLinks((prev) => ({ ...prev, [b.id]: { productId: '', customUrl: v } }))}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={savingPromos}>Save Promotions</Button>
        </div>
      </form>

      {/* ── Store Sections ─────────────────────────────────────────────── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Storefront Sections</p>
          <p className="text-[11px] text-[#737373] mt-1">
            Curated product carousels shown on your store homepage. Drag to reorder.
          </p>
        </div>
        <div className="px-6 py-5 space-y-5">
          {/* Existing sections */}
          {sections.length > 0 ? (
            <div className="divide-y divide-[#E5E5E5] border border-[#E5E5E5]">
              {sections.map((s, i) => (
                <div key={s.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex flex-col gap-0.5 flex-shrink-0">
                    <button type="button" onClick={() => moveSection(i, -1)} disabled={i === 0}
                      className="text-[#AAAAAA] hover:text-[#0A0A0A] disabled:opacity-20 leading-none text-[10px]">▲</button>
                    <button type="button" onClick={() => moveSection(i, 1)} disabled={i === sections.length - 1}
                      className="text-[#AAAAAA] hover:text-[#0A0A0A] disabled:opacity-20 leading-none text-[10px]">▼</button>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#0A0A0A] truncate">{s.title}</p>
                    <p className="text-[10px] text-[#737373]">
                      {s.type === 'new_arrivals' ? 'New Arrivals' :
                       s.type === 'featured'     ? 'Featured Products' :
                       s.type === 'on_sale'      ? 'On Sale' :
                       s.type === 'best_sellers' ? 'Best Sellers' :
                       `Category: ${s.category}`}
                      {' · '}{s.limit} products
                    </p>
                  </div>
                  <button type="button" onClick={() => removeSection(s.id)}
                    className="text-[#737373] hover:text-red-600 transition-colors flex-shrink-0">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
                      <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#737373]">No sections yet. Add one below.</p>
          )}

          {/* Add section form */}
          <div className="border border-[#E5E5E5] bg-[#F9F9F9] px-4 py-4 space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Add Section</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Type</label>
                <select
                  value={newSection.type}
                  onChange={(e) => {
                    const t = e.target.value as StoreSection['type'];
                    const autoTitle: Record<string, string> = {
                      new_arrivals: 'New Arrivals',
                      featured: 'Featured Products',
                      on_sale: 'On Sale',
                      best_sellers: 'Best Sellers',
                    };
                    setNewSection((p) => ({ ...p, type: t, title: autoTitle[t] ?? p.title }));
                  }}
                  className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                >
                  <option value="new_arrivals">New Arrivals</option>
                  <option value="featured">Featured Products</option>
                  <option value="on_sale">On Sale</option>
                  <option value="best_sellers">Best Sellers</option>
                  <option value="category">By Category</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Section Title</label>
                <input
                  type="text"
                  placeholder="e.g. New Arrivals"
                  value={newSection.title}
                  onChange={(e) => setNewSection((p) => ({ ...p, title: e.target.value }))}
                  className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {newSection.type === 'category' && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Category</label>
                  <select
                    value={newSection.category}
                    onChange={(e) => setNewSection((p) => ({ ...p, category: e.target.value }))}
                    className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Max products</label>
                <input
                  type="number" min="2" max="20"
                  value={newSection.limit}
                  onChange={(e) => setNewSection((p) => ({ ...p, limit: e.target.value }))}
                  className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-black"
                />
              </div>
            </div>
            <button type="button" onClick={addSection}
              className="border border-[#0A0A0A] text-[#0A0A0A] px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent hover:border-accent hover:text-white transition-colors">
              + Add Section
            </button>
          </div>
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="button" onClick={saveSectionsConfig} loading={savingSections}>Save Sections</Button>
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
              className="border border-[#0A0A0A] text-[#0A0A0A] px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent hover:border-accent hover:text-white transition-colors">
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
