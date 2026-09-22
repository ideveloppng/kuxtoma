'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const SETTINGS_TABS = [
  { href: '/vendor/settings/account',    label: 'Account' },
  { href: '/vendor/settings/profile',    label: 'Profile' },
  { href: '/vendor/settings/social',     label: 'Social' },
  { href: '/vendor/settings/url',        label: 'Store URL' },
  { href: '/vendor/settings/promotions', label: 'Promotions' },
  { href: '/vendor/settings/sections',   label: 'Sections' },
  { href: '/vendor/settings/payment',    label: 'Payment' },
  { href: '/vendor/settings/delivery',   label: 'Delivery' },
];

export default function SettingsNav() {
  const pathname = usePathname();
  return (
    <div role="tablist" aria-label="Settings" className="ui-round mb-6 inline-flex flex-wrap gap-1 rounded-full bg-soft p-1">
      {SETTINGS_TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          role="tab"
          aria-selected={pathname === t.href}
          className={`rounded-full px-4 py-1.5 text-[0.8125rem] font-medium transition-colors ${
            pathname === t.href
              ? 'bg-ink text-page'
              : 'text-muted hover:text-ink'
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
