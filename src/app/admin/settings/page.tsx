'use client';

import { useEffect, useState } from 'react';
import { getPlatformPaymentConfig, savePlatformPaymentConfig } from '../../../lib/firestore';
import type { PlatformPaymentConfig } from '../../../lib/types';
import { Input } from '../../../components/Input';
import Button from '../../../components/Button';
import AlertEmailCard from './_components/AlertEmailCard';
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
    return <div className="text-sm text-muted">Loading...</div>;
  }

  return (
    <div className="w-full space-y-4">
      <div>
        <h1 className="kd-title">Settings</h1>
      </div>

      <AlertEmailCard />

      <div className="kd-two is-even">
      {/* ── Subscription payment methods ──────────────────────────────────────── */}
      <form onSubmit={handleSave} className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-6 py-5">
          <p className="field-label text-ink">Subscription Payment Methods</p>
          <p className="mt-1 text-[0.8125rem] text-muted">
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
                className="kd-switch"
              />
              <div>
                <p className="text-sm font-medium text-ink">Bank Transfer</p>
                <p className="text-[0.8125rem] text-muted">Vendors transfer to your account and upload proof of payment.</p>
              </div>
            </label>

            {config.bankTransferEnabled && (
              <div className="space-y-4">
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

          <div className="space-y-3 border-t border-hairline pt-4">
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={config.paystackEnabled ?? false}
                onChange={(e) => set('paystackEnabled', e.target.checked)}
                className="kd-switch"
              />
              <div>
                <p className="text-sm font-medium text-ink">Online Payment (Paystack)</p>
                <p className="text-[0.8125rem] text-muted">Vendors pay via card or bank account. Plans activate instantly after payment.</p>
              </div>
            </label>
            {config.paystackEnabled && !process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY && (
              <p className="text-[0.8125rem] text-warning-strong">
                NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY is not set in your environment, Paystack will not appear to vendors until it is configured.
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-hairline px-6 py-5">
          <Button type="submit" loading={saving}>Save Settings</Button>
        </div>
      </form>

      {/* ── Social links ─────────────────────────────────────────────────────── */}
      <form onSubmit={handleSave} className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-6 py-5">
          <p className="field-label text-ink">Homepage Social Links</p>
          <p className="mt-1 text-[0.8125rem] text-muted">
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
        <div className="border-t border-hairline px-6 py-5">
          <Button type="submit" loading={saving}>Save Social Links</Button>
        </div>
      </form>

      {/* ── Support WhatsApp ──────────────────────────────────────────────────── */}
      <div className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-6 py-5">
          <p className="field-label text-ink">Support WhatsApp</p>
          <p className="mt-1 text-[0.8125rem] text-muted">
            The number shown in the WhatsApp chat bubble on the homepage and vendor dashboard.
          </p>
        </div>
        <div className="px-6 py-5">
          <Input
            label="WhatsApp Number"
            placeholder="e.g. 2348012345678 (country code, no + or spaces)"
            hint="Include country code. Digits only, no +, spaces, or dashes."
            value={config.supportWhatsapp ?? ''}
            onChange={(e) => set('supportWhatsapp', e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <div className="border-t border-hairline px-6 py-5">
          <Button loading={saving} onClick={handleSave as never}>Save Settings</Button>
        </div>
      </div>

      {/* ── Contact Information ─────────────────────────────────────────── */}
      <form onSubmit={handleSave} className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-6 py-5">
          <p className="field-label text-ink">Contact Page Information</p>
          <p className="mt-1 text-[0.8125rem] text-muted">
            Shown on the public Contact page. Leave blank to hide a field.
          </p>
        </div>
        <div className="px-6 py-5 space-y-4">
          <Input label="Contact Email" placeholder="hello@kuxtoma.com" value={config.contactEmail ?? ''} onChange={(e) => set('contactEmail', e.target.value)} />
          <Input label="Phone Number" placeholder="+234 800 000 0000" value={config.contactPhone ?? ''} onChange={(e) => set('contactPhone', e.target.value)} />
          <Input label="Address / Location" placeholder="Lagos, Nigeria" value={config.contactAddress ?? ''} onChange={(e) => set('contactAddress', e.target.value)} />
        </div>
        <div className="border-t border-hairline px-6 py-5">
          <Button type="submit" loading={saving}>Save Contact Info</Button>
        </div>
      </form>
      </div>
    </div>
  );
}
