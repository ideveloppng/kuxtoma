'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import {
  getStoreByVendorId, createStore, updateStore, checkSlugAvailable, setUser,
  getProductsForStore, getFashionStyles, getSalonServices,
} from '../../../../lib/firestore';
import type { Store, StoreType, StoreSection } from '../../../../lib/types';
import { Input, Textarea } from '../../../../components/Input';
import Button from '../../../../components/Button';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../../config/firebase';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../../components/ConfirmProvider';
import Image from 'next/image';
import Link from 'next/link';
import SettingsNav from '../_components/SettingsNav';

const CATEGORIES = [
  'Fashion & Apparel', 'Electronics', 'Food & Beverages', 'Health & Beauty',
  'Home & Garden', 'Sports & Outdoors', 'Books & Education', 'Arts & Crafts', 'Other',
];

function mkId() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

function buildDefaultSections(storeType: StoreType): StoreSection[] {
  if (storeType === 'fashion') {
    return [
      { id: mkId(), title: 'Featured Styles',  type: 'featured_styles',  limit: 8 },
      { id: mkId(), title: 'New Styles',        type: 'new_styles',        limit: 8 },
      { id: mkId(), title: 'On Sale',           type: 'on_sale_styles',    limit: 8 },
    ];
  }
  if (storeType === 'salon') {
    return [
      { id: mkId(), title: 'Featured Services', type: 'featured_services', limit: 8 },
      { id: mkId(), title: 'New Services',       type: 'new_services',      limit: 8 },
      { id: mkId(), title: 'On Sale',            type: 'on_sale_services',  limit: 8 },
    ];
  }
  return [
    { id: mkId(), title: 'New Arrivals',      type: 'new_arrivals',  limit: 8 },
    { id: mkId(), title: 'Featured Products', type: 'featured',      limit: 8 },
    { id: mkId(), title: 'On Sale',           type: 'on_sale',       limit: 8 },
    { id: mkId(), title: 'Best Sellers',      type: 'best_sellers',  limit: 8 },
  ];
}

const STORE_TYPE_META: Record<StoreType, { label: string; noun: string }> = {
  storefront: { label: 'Online Store', noun: 'product' },
  fashion: { label: 'Fashion Designer', noun: 'style' },
  salon: { label: 'Salon / Spa', noun: 'service' },
};

async function countStoreTypeItems(storeId: string, storeType: StoreType): Promise<number> {
  if (storeType === 'fashion') return (await getFashionStyles(storeId)).length;
  if (storeType === 'salon') return (await getSalonServices(storeId)).length;
  return (await getProductsForStore(storeId)).length;
}

export default function SettingsProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const confirmDialog = useConfirm();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingType, setChangingType] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [storeType, setStoreType] = useState<StoreType>('storefront');
  const [form, setForm] = useState({
    name: '', category: '', description: '', contactEmail: '',
    contactPhone: '', whatsappNumber: '', address: '',
  });

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) {
        setStoreType(s.storeType ?? 'storefront');
        setForm({
          name: s.name,
          category: s.category ?? '',
          description: s.description,
          contactEmail: s.contactEmail,
          contactPhone: s.contactPhone ?? '',
          whatsappNumber: s.whatsappNumber ?? '',
          address: s.address ?? '',
        });
      } else if (profile) {
        // Pre-fill contact info from profile for first-time setup
        setForm((p) => ({ ...p, contactEmail: profile.email ?? '', contactPhone: profile.phone ?? '' }));
      }
      setLoading(false);
    });
  }, [user, profile]);

  function set(field: string, value: string) { setForm((p) => ({ ...p, [field]: value })); }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !profile) return;

    if (!form.name.trim()) { toast.error('Store name is required.'); return; }
    if (!form.category) { toast.error('Category is required.'); return; }

    setSaving(true);
    try {
      let logoUrl = store?.logoUrl;
      let bannerUrl = store?.bannerUrl;

      if (store) {
        // Existing store — update
        if (logoFile) { const r = ref(storage, `stores/${store.id}/logo`); await uploadBytes(r, logoFile); logoUrl = await getDownloadURL(r); }
        if (bannerFile) { const r = ref(storage, `stores/${store.id}/banner`); await uploadBytes(r, bannerFile); bannerUrl = await getDownloadURL(r); }
        await updateStore(store.id, { ...form, logoUrl, bannerUrl });
        setStore((prev) => prev ? { ...prev, ...form, logoUrl, bannerUrl } : null);
        toast.success('Store details saved');
      } else {
        // First-time setup — create store and go live immediately
        if (logoFile) {
          const r = ref(storage, `vendor-logos/${user.uid}/logo`);
          await uploadBytes(r, logoFile);
          logoUrl = await getDownloadURL(r);
        }

        let slug = form.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
        if (!(await checkSlugAvailable(slug))) {
          let n = 2;
          while (!(await checkSlugAvailable(`${slug}-${n}`))) n++;
          slug = `${slug}-${n}`;
        }

        const storeId = await createStore({
          vendorId: user.uid,
          vendorEmail: profile.email ?? '',
          storeType,
          name: form.name.trim(),
          slug,
          description: form.description,
          category: form.category,
          contactEmail: form.contactEmail || profile.email || '',
          contactPhone: form.contactPhone,
          whatsappNumber: form.whatsappNumber || undefined,
          address: form.address || undefined,
          status: 'approved',
          logoUrl,
          enableOnlinePayments: false,
          enableBankTransfer: true,
          plan: 'starter',
          planStatus: 'active',
          sections: buildDefaultSections(storeType),
        });

        await setUser(user.uid, { storeId }, 'vendor');
        await refreshProfile();

        const newStore = await getStoreByVendorId(user.uid);
        setStore(newStore);
        toast.success('Your store is live!');
      }
    } catch (err) {
      console.error('[settings/profile]', err);
      toast.error('Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function handleChangeStoreType(newType: StoreType) {
    if (!store || newType === store.storeType) { setStoreType(newType); return; }

    const oldType = store.storeType ?? 'storefront';
    setChangingType(true);
    try {
      const count = await countStoreTypeItems(store.id, oldType);
      const oldMeta = STORE_TYPE_META[oldType];
      const newMeta = STORE_TYPE_META[newType];
      const message = count > 0
        ? `You have ${count} ${oldMeta.noun}${count === 1 ? '' : 's'} in your "${oldMeta.label}" store. Switching to "${newMeta.label}" will hide them from your dashboard and storefront — they won't be deleted, and switching back to "${oldMeta.label}" will bring them back. Continue?`
        : `Switch your store to "${newMeta.label}"? This changes your dashboard sections and storefront layout.`;

      const ok = await confirmDialog({ title: 'Change Store Type', message, confirmLabel: 'Continue' });
      if (!ok) return;

      await updateStore(store.id, { storeType: newType, sections: buildDefaultSections(newType) });
      setStore((prev) => prev ? { ...prev, storeType: newType, sections: buildDefaultSections(newType) } : null);
      setStoreType(newType);
      toast.success(`Store type changed to ${newMeta.label}`);
    } catch (err) {
      console.error('[settings/profile] change store type', err);
      toast.error('Failed to change store type. Please try again.');
    } finally {
      setChangingType(false);
    }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  const isFirstSetup = !store;
  const storeUrl = store
    ? (store.subdomain ? `https://${store.subdomain}.kuxtoma.com` : `https://kuxtoma.com/${store.slug}`)
    : null;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Settings</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
          {isFirstSetup ? 'Set Up Your Store' : 'Store Profile'}
        </h2>
      </div>

      {!isFirstSetup && <SettingsNav />}

      {/* Live store URL banner */}
      {store?.status === 'approved' && storeUrl && (
        <div className="border border-[#E5E5E5] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-0.5">Your Store is Live</p>
            <p className="text-sm font-bold text-[#0A0A0A] truncate">{storeUrl}</p>
          </div>
          <Link
            href={storeUrl}
            target="_blank"
            className="flex-shrink-0 bg-accent text-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] hover:bg-accent/80 transition-colors"
          >
            Visit Store →
          </Link>
        </div>
      )}

      {isFirstSetup && (
        <div className="border border-[#E5E5E5] bg-white px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#737373] mb-1">How it works</p>
          <p className="text-sm text-[#737373]">
            Fill in your store details below. Once you save, your store goes live instantly — no approval needed.
          </p>
        </div>
      )}

      <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Business Type</p>
            <p className="text-xs text-[#737373] mt-0.5">
              {isFirstSetup
                ? 'Choose the type that best describes your business. This shapes your dashboard and storefront.'
                : 'Picked the wrong type by mistake? You can change it — existing data for your current type is kept, not deleted.'}
            </p>
          </div>
          <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {([
              { value: 'storefront', label: 'Online Store', desc: 'Sell physical products, manage inventory, and process orders with delivery.' },
              { value: 'fashion',    label: 'Fashion Designer', desc: 'Custom-made clothing: styles, fabrics, measurements, and bespoke orders.' },
              { value: 'salon',      label: 'Salon / Spa', desc: 'Appointment-based services: working hours, time slots, and bookings.' },
            ] as { value: StoreType; label: string; desc: string }[]).map((t) => (
              <button
                key={t.value}
                type="button"
                disabled={changingType}
                onClick={() => isFirstSetup ? setStoreType(t.value) : handleChangeStoreType(t.value)}
                className={`text-left p-4 border-2 transition-colors disabled:opacity-50 ${
                  storeType === t.value
                    ? 'border-black bg-black text-white'
                    : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#0A0A0A] hover:border-black'
                }`}
              >
                <p className="text-[11px] font-bold uppercase tracking-widest mb-1.5">{t.label}</p>
                <p className={`text-xs leading-relaxed ${storeType === t.value ? 'text-white/70' : 'text-[#737373]'}`}>{t.desc}</p>
              </button>
            ))}
          </div>
      </div>

      <form onSubmit={handleSave} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
            {isFirstSetup ? 'Store Details' : 'Store Profile'}
          </p>
        </div>
        <div className="px-6 py-5 space-y-4">
          {/* Logo */}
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
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                Store Logo <span className="font-normal normal-case tracking-normal text-[#737373] text-[11px]">(optional)</span>
              </label>
              <input
                type="file" accept="image/*"
                onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-accent file:mr-4 file:border-0 file:bg-accent file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
              />
            </div>
          </div>

          {/* Banner (existing stores only) */}
          {!isFirstSetup && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                Banner Image <span className="font-normal normal-case tracking-normal text-[#737373] text-[11px]">(optional)</span>
              </label>
              {store?.bannerUrl && (
                <div className="relative w-full h-24 border border-[#E5E5E5] mb-1">
                  <Image src={store.bannerUrl} alt="Banner" fill className="object-cover" />
                </div>
              )}
              <input
                type="file" accept="image/*"
                onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)}
                className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-accent file:mr-4 file:border-0 file:bg-accent file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
              />
            </div>
          )}

          <Input label="Store Name" required value={form.name} onChange={(e) => set('name', e.target.value)} />

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Category</label>
            <select
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
              required
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
            >
              <option value="">Select category</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <Textarea
            label="Description"
            placeholder="Tell customers about your store..."
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
          <Input label="Contact Email" type="email" required value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
          <Input label="Contact Phone" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} />
          <Input
            label="WhatsApp Number"
            type="tel"
            placeholder="+2348012345678"
            hint="Include country code. Customers will be able to message you directly."
            value={form.whatsappNumber}
            onChange={(e) => set('whatsappNumber', e.target.value)}
          />
          <Textarea label="Address" rows={2} value={form.address} onChange={(e) => set('address', e.target.value)} />
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={saving}>
            {isFirstSetup ? 'Create Store & Go Live' : 'Save Store Details'}
          </Button>
        </div>
      </form>
    </div>
  );
}
