'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../../lib/firestore';
import type { Store } from '../../../../lib/types';
import Button from '../../../../components/Button';
import toast from 'react-hot-toast';
import SettingsNav from '../_components/SettingsNav';

export default function SettingsSocialPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [socialLinks, setSocialLinks] = useState({ instagram: '', tiktok: '', facebook: '', twitter: '', youtube: '' });

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) setSocialLinks({ instagram: s.socialLinks?.instagram ?? '', tiktok: s.socialLinks?.tiktok ?? '', facebook: s.socialLinks?.facebook ?? '', twitter: s.socialLinks?.twitter ?? '', youtube: s.socialLinks?.youtube ?? '' });
      setLoading(false);
    });
  }, [user]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSaving(true);
    try {
      const cleaned = Object.fromEntries(Object.entries(socialLinks).filter(([, v]) => v.trim()));
      await updateStore(store.id, { socialLinks: Object.keys(cleaned).length ? cleaned : undefined });
      toast.success('Social links saved');
    } catch { toast.error('Failed to save'); } finally { setSaving(false); }
  }

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-1">Settings</p>
        <h2 className="text-2xl font-bold tracking-tighter text-ink">Social Links</h2>
      </div>
      <SettingsNav />
      <form onSubmit={handleSave} className="border border-hairline bg-page">
        <div className="px-6 py-5 border-b border-hairline">
          <p className="text-[10px] font-bold uppercase tracking-widest text-ink">Social Media Links</p>
          <p className="text-[11px] text-muted mt-1">Shown as icons in your store footer.</p>
        </div>
        <div className="px-6 py-5 space-y-3">
          {([
            { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourstore' },
            { key: 'tiktok',    label: 'TikTok',    placeholder: 'https://tiktok.com/@yourstore' },
            { key: 'facebook',  label: 'Facebook',  placeholder: 'https://facebook.com/yourstore' },
            { key: 'twitter',   label: 'Twitter / X', placeholder: 'https://twitter.com/yourstore' },
            { key: 'youtube',   label: 'YouTube',   placeholder: 'https://youtube.com/@yourstore' },
          ] as { key: keyof typeof socialLinks; label: string; placeholder: string }[]).map(({ key, label, placeholder }) => (
            <div key={key} className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted sm:w-24 flex-shrink-0">{label}</label>
              <input type="url" placeholder={placeholder} value={socialLinks[key]}
                onChange={(e) => setSocialLinks((p) => ({ ...p, [key]: e.target.value }))}
                className="flex-1 min-w-0 border border-hairline px-4 py-2.5 text-sm bg-soft focus:outline-none focus:border-ink" />
            </div>
          ))}
        </div>
        <div className="px-6 py-5 border-t border-hairline">
          <Button type="submit" loading={saving}>Save Social Links</Button>
        </div>
      </form>
    </div>
  );
}
