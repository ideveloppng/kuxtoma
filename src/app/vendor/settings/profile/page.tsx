'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import {
  getStoreByVendorId, createStore, updateStore, checkSlugAvailable, setUser,
  getProductsForStore, getFashionStyles, getSalonServices,
} from '../../../../lib/firestore';
import type { Store, StoreType } from '../../../../lib/types';
import { STORE_TYPES, getStoreTypeConfig, buildDefaultSections, getBusinessCategories } from '../../../../lib/storeTypes';
import { Input, Textarea } from '../../../../components/Input';
import Button from '../../../../components/Button';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../../config/firebase';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../../components/ConfirmProvider';
import Image from 'next/image';
import Link from 'next/link';
import SettingsNav from '../_components/SettingsNav';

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
      const oldMeta = getStoreTypeConfig(oldType);
      const newMeta = getStoreTypeConfig(newType);
      const message = oldMeta.usesProducts && newMeta.usesProducts
        ? `Switch your store to "${newMeta.label}"? Your ${count} ${oldMeta.noun}${count === 1 ? '' : 's'} carry over and stay available, and your storefront sections reset to the "${newMeta.label}" defaults.`
        : count > 0
        ? `You have ${count} ${oldMeta.noun}${count === 1 ? '' : 's'} in your "${oldMeta.label}" store. Switching to "${newMeta.label}" will hide them from your dashboard and storefront, they won't be deleted, and switching back to "${oldMeta.label}" will bring them back. Continue?`
        : `Switch your store to "${newMeta.label}"? This changes your dashboard sections and storefront layout.`;

      const ok = await confirmDialog({ title: 'Change Store Type', message, confirmLabel: 'Continue' });
      if (!ok) return;

      const sections = buildDefaultSections(newType);
      await updateStore(store.id, { storeType: newType, sections });
      setStore((prev) => prev ? { ...prev, storeType: newType, sections } : null);
      setStoreType(newType);
      toast.success(`Store type changed to ${newMeta.label}`);
    } catch (err) {
      console.error('[settings/profile] change store type', err);
      toast.error('Failed to change store type. Please try again.');
    } finally {
      setChangingType(false);
    }
  }

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  const isFirstSetup = !store;
  const storeUrl = store
    ? (store.subdomain ? `https://${store.subdomain}.kuxtoma.com` : `https://kuxtoma.com/${store.slug}`)
    : null;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="field-label mb-1">Settings</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">
          {isFirstSetup ? 'Set Up Your Store' : 'Store Profile'}
        </h2>
      </div>

      {!isFirstSetup && <SettingsNav />}

      {/* Live store URL banner */}
      {store?.status === 'approved' && storeUrl && (
        <div className="flex flex-col gap-3 rounded-ui border border-hairline bg-page px-5 py-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="field-label mb-0.5">Your Store is Live</p>
            <p className="truncate text-sm font-medium text-ink">{storeUrl}</p>
          </div>
          <Link href={storeUrl} target="_blank" className="btn btn-primary btn-sm flex-shrink-0">
            <span className="btn-label">Visit Store</span>
          </Link>
        </div>
      )}

      {isFirstSetup && (
        <div className="border border-hairline bg-page px-5 py-4">
          <p className="field-label mb-1">How it works</p>
          <p className="text-sm text-muted">
            Fill in your store details below. Once you save, your store goes live instantly, no approval needed.
          </p>
        </div>
      )}

      <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-6 py-4">
            <p className="field-label text-ink">Business Type</p>
            <p className="mt-0.5 text-xs text-muted">
              {isFirstSetup
                ? 'Choose the type that best describes your business. This shapes your dashboard and storefront.'
                : 'Picked the wrong type by mistake? You can change it, existing data for your current type is kept, not deleted.'}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 px-6 py-5 sm:grid-cols-2">
            {STORE_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                disabled={changingType}
                onClick={() => isFirstSetup ? setStoreType(t.value) : handleChangeStoreType(t.value)}
                className={`rounded-ui border-2 p-4 text-left transition-colors disabled:opacity-50 ${
                  storeType === t.value
                    ? 'border-ink bg-ink text-page'
                    : 'border-hairline bg-soft text-ink hover:border-ink'
                }`}
              >
                <p className={`field-label mb-1.5 ${storeType === t.value ? "text-page" : ""}`}>{t.label}</p>
                <p className={`text-xs leading-relaxed ${storeType === t.value ? 'text-white/70' : 'text-muted'}`}>{t.desc}</p>
              </button>
            ))}
          </div>
      </div>

      <form onSubmit={handleSave} className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-6 py-5">
          <p className="field-label text-ink">
            {isFirstSetup ? 'Store Details' : 'Store Profile'}
          </p>
        </div>
        <div className="space-y-4 px-6 py-5">
          {/* Logo */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {store?.logoUrl ? (
              <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-ui border border-hairline">
                <Image src={store.logoUrl} alt="Logo" fill className="object-cover" />
              </div>
            ) : (
              <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-ui border border-hairline bg-soft">
                <span className="field-label">Logo</span>
              </div>
            )}
            <div className="flex flex-1 flex-col gap-1.5">
              <label className="field-label text-ink">
                Store Logo <span className="text-[0.75rem] font-normal normal-case tracking-normal text-muted">(optional)</span>
              </label>
              <input
                type="file" accept="image/*"
                onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                className="rounded-ui border border-hairline bg-soft px-4 py-3 text-sm focus:border-accent focus:outline-none file:mr-4 file:rounded-full file:border-0 file:bg-accent file:px-3 file:py-1 file:text-[0.75rem] file:font-medium file:text-white"
              />
            </div>
          </div>

          {/* Banner (existing stores only) */}
          {!isFirstSetup && (
            <div className="flex flex-col gap-1.5">
              <label className="field-label text-ink">
                Banner Image <span className="text-[0.75rem] font-normal normal-case tracking-normal text-muted">(optional)</span>
              </label>
              {store?.bannerUrl && (
                <div className="relative mb-1 h-24 w-full overflow-hidden rounded-ui border border-hairline">
                  <Image src={store.bannerUrl} alt="Banner" fill className="object-cover" />
                </div>
              )}
              <input
                type="file" accept="image/*"
                onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)}
                className="rounded-ui border border-hairline bg-soft px-4 py-3 text-sm focus:border-accent focus:outline-none file:mr-4 file:rounded-full file:border-0 file:bg-accent file:px-3 file:py-1 file:text-[0.75rem] file:font-medium file:text-white"
              />
            </div>
          )}

          <Input label={storeType === 'restaurant' ? 'Restaurant Name' : 'Store Name'} required value={form.name} onChange={(e) => set('name', e.target.value)} />

          <div className="flex flex-col gap-1.5">
            <label className="field-label text-ink">Category</label>
            <select
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
              required
              className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink focus:border-ink focus:outline-none"
            >
              <option value="">Select category</option>
              {(getBusinessCategories(storeType).includes(form.category) || !form.category ? getBusinessCategories(storeType) : [form.category, ...getBusinessCategories(storeType)]).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <Textarea
            label="Description"
            placeholder={storeType === 'restaurant' ? 'Tell customers about your cuisine, specialties and story...' : 'Tell customers about your store...'}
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
        <div className="border-t border-hairline px-6 py-5">
          <Button type="submit" loading={saving}>
            {isFirstSetup ? 'Create Store & Go Live' : 'Save Store Details'}
          </Button>
        </div>
      </form>
    </div>
  );
}
