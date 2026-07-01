'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../../lib/firestore';
import type { Store } from '../../../../lib/types';
import { Input, Textarea } from '../../../../components/Input';
import Button from '../../../../components/Button';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../../config/firebase';
import toast from 'react-hot-toast';
import Image from 'next/image';
import SettingsNav from '../_components/SettingsNav';

export default function SettingsProfilePage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [form, setForm] = useState({ name: '', description: '', contactEmail: '', contactPhone: '', whatsappNumber: '', address: '' });

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) setForm({ name: s.name, description: s.description, contactEmail: s.contactEmail, contactPhone: s.contactPhone ?? '', whatsappNumber: s.whatsappNumber ?? '', address: s.address ?? '' });
      setLoading(false);
    });
  }, [user]);

  function set(field: string, value: string) { setForm((p) => ({ ...p, [field]: value })); }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSaving(true);
    try {
      let logoUrl = store.logoUrl;
      let bannerUrl = store.bannerUrl;
      if (logoFile) { const r = ref(storage, `stores/${store.id}/logo`); await uploadBytes(r, logoFile); logoUrl = await getDownloadURL(r); }
      if (bannerFile) { const r = ref(storage, `stores/${store.id}/banner`); await uploadBytes(r, bannerFile); bannerUrl = await getDownloadURL(r); }
      await updateStore(store.id, { ...form, logoUrl, bannerUrl });
      setStore((prev) => prev ? { ...prev, ...form, logoUrl, bannerUrl } : null);
      toast.success('Store details saved');
    } catch { toast.error('Failed to save'); } finally { setSaving(false); }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Settings</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Store Profile</h2>
      </div>
      <SettingsNav />
      <form onSubmit={handleSave} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Store Profile</p>
        </div>
        <div className="px-6 py-5 space-y-4">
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
              <input type="file" accept="image/*" onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-accent file:mr-4 file:border-0 file:bg-accent file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Banner Image</label>
            {store?.bannerUrl && <div className="relative w-full h-24 border border-[#E5E5E5] mb-1"><Image src={store.bannerUrl} alt="Banner" fill className="object-cover" /></div>}
            <input type="file" accept="image/*" onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)}
              className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-accent file:mr-4 file:border-0 file:bg-accent file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1" />
          </div>
          <Input label="Store Name" required value={form.name} onChange={(e) => set('name', e.target.value)} />
          <Textarea label="Description" placeholder="Tell customers about your store..." value={form.description} onChange={(e) => set('description', e.target.value)} />
          <Input label="Contact Email" type="email" required value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
          <Input label="Contact Phone" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} />
          <Input label="WhatsApp Number" type="tel" placeholder="+2348012345678" hint="Include country code. Customers will be able to message you directly." value={form.whatsappNumber} onChange={(e) => set('whatsappNumber', e.target.value)} />
          <Textarea label="Address" rows={2} value={form.address} onChange={(e) => set('address', e.target.value)} />
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={saving}>Save Store Details</Button>
        </div>
      </form>
    </div>
  );
}
