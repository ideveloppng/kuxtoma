'use client';

import { useEffect, useState } from 'react';
import { getPlatformPaymentConfig, savePlatformPaymentConfig } from '../../../lib/firestore';
import type { PlatformPaymentConfig } from '../../../lib/types';
import { Input } from '../../../components/Input';
import Button from '../../../components/Button';
import toast from 'react-hot-toast';

const DEFAULT_CONFIG: PlatformPaymentConfig = {
  bankTransferEnabled: true,
  bankName: '',
  bankAccountNumber: '',
  bankAccountName: '',
  supportWhatsapp: '',
  contactEmail: '',
  contactPhone: '',
  contactAddress: '',
};

export default function AdminSettingsPage() {
  const [config, setConfig] = useState<PlatformPaymentConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);

  useEffect(() => {
    getPlatformPaymentConfig().then((c) => {
      if (c) setConfig(c);
      setLoading(false);
    });
  }, []);

  function set(field: keyof PlatformPaymentConfig, value: string | boolean) {
    setConfig((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await savePlatformPaymentConfig(config);
      toast.success('Settings saved');
    } catch {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="text-sm text-[#737373]">Loading...</div>;
  }

  return (
    <div className="space-y-6 w-full max-w-3xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Admin</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Settings</h2>
      </div>

      {/* ── Support WhatsApp ──────────────────────────────────────────────────── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Support WhatsApp</p>
          <p className="text-[11px] text-[#737373] mt-1">
            The number shown in the WhatsApp chat bubble on the homepage and vendor dashboard.
          </p>
        </div>
        <div className="px-6 py-5">
          <Input
            label="WhatsApp Number"
            placeholder="e.g. 2348012345678 (country code, no + or spaces)"
            hint="Include country code. Digits only — no +, spaces, or dashes."
            value={config.supportWhatsapp ?? ''}
            onChange={(e) => set('supportWhatsapp', e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button loading={saving} onClick={handleSave as never}>Save Settings</Button>
        </div>
      </div>

      {/* ── Subscription payment methods ──────────────────────────────────────── */}
      <form onSubmit={handleSave} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Subscription Payment Methods</p>
          <p className="text-[11px] text-[#737373] mt-1">
            Configure how vendors pay for their subscription plans. Enabled methods appear on the vendor upgrade page.
          </p>
        </div>

        <div className="px-6 py-5 space-y-6">
          {/* Bank Transfer */}
          <div className="space-y-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.bankTransferEnabled}
                onChange={(e) => set('bankTransferEnabled', e.target.checked)}
                className="w-4 h-4 accent-black"
              />
              <div>
                <p className="text-sm font-bold text-[#0A0A0A]">Bank Transfer</p>
                <p className="text-[11px] text-[#737373]">Vendors transfer to your account and upload proof of payment.</p>
              </div>
            </label>

            {config.bankTransferEnabled && (
              <div className="ml-7 space-y-4 border-l-2 border-[#E5E5E5] pl-5">
                <Input
                  label="Bank Name"
                  placeholder="e.g. First Bank"
                  value={config.bankName}
                  onChange={(e) => set('bankName', e.target.value)}
                  required
                />
                <Input
                  label="Account Number"
                  placeholder="0123456789"
                  value={config.bankAccountNumber}
                  onChange={(e) => set('bankAccountNumber', e.target.value)}
                  required
                />
                <Input
                  label="Account Name"
                  placeholder="Kuxtoma Ltd."
                  value={config.bankAccountName}
                  onChange={(e) => set('bankAccountName', e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          <div className="border-t border-[#E5E5E5] pt-4 space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.paystackEnabled ?? false}
                onChange={(e) => set('paystackEnabled', e.target.checked)}
                className="w-4 h-4 accent-black"
              />
              <div>
                <p className="text-sm font-bold text-[#0A0A0A]">Online Payment (Paystack)</p>
                <p className="text-[11px] text-[#737373]">Vendors pay via card or bank account. Plans activate instantly after payment.</p>
              </div>
            </label>
            {config.paystackEnabled && !process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY && (
              <p className="ml-7 text-[11px] text-amber-600">
                NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY is not set in your environment — Paystack will not appear to vendors until it is configured.
              </p>
            )}
          </div>
        </div>

        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={saving}>Save Settings</Button>
        </div>
      </form>

      {/* ── Social links ─────────────────────────────────────────────────────── */}
      <form onSubmit={handleSave} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Homepage Social Links</p>
          <p className="text-[11px] text-[#737373] mt-1">
            Icons appear in the footer of the main Kuxtoma landing page. Leave blank to hide.
          </p>
        </div>
        <div className="px-6 py-5 space-y-4">
          {([
            ['socialInstagram', 'Instagram', 'https://instagram.com/yourhandle'],
            ['socialTiktok',    'TikTok',    'https://tiktok.com/@yourhandle'],
            ['socialTwitter',   'X / Twitter','https://x.com/yourhandle'],
            ['socialFacebook',  'Facebook',  'https://facebook.com/yourpage'],
            ['socialYoutube',   'YouTube',   'https://youtube.com/@yourchannel'],
            ['socialLinkedin',  'LinkedIn',  'https://linkedin.com/company/yourcompany'],
          ] as [keyof PlatformPaymentConfig, string, string][]).map(([field, label, placeholder]) => (
            <Input
              key={field}
              label={label}
              placeholder={placeholder}
              value={(config[field] as string) ?? ''}
              onChange={(e) => set(field, e.target.value)}
            />
          ))}
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={saving}>Save Social Links</Button>
        </div>
      </form>

      {/* ── Contact Information ─────────────────────────────────────────── */}
      <form onSubmit={handleSave} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Contact Page Information</p>
          <p className="text-[11px] text-[#737373] mt-1">
            Shown on the public Contact page. Leave blank to hide a field.
          </p>
        </div>
        <div className="px-6 py-5 space-y-4">
          <Input label="Contact Email" placeholder="hello@kuxtoma.com" value={config.contactEmail ?? ''} onChange={(e) => set('contactEmail', e.target.value)} />
          <Input label="Phone Number" placeholder="+234 800 000 0000" value={config.contactPhone ?? ''} onChange={(e) => set('contactPhone', e.target.value)} />
          <Input label="Address / Location" placeholder="Lagos, Nigeria" value={config.contactAddress ?? ''} onChange={(e) => set('contactAddress', e.target.value)} />
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={saving}>Save Contact Info</Button>
        </div>
      </form>
    </div>
  );
}
