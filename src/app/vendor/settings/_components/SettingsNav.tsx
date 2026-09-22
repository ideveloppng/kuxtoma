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
    <div className="flex flex-wrap gap-1 border-b border-hairline mb-6 pb-0">
      {SETTINGS_TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`px-4 py-2.5 text-[10px] font-bold tracking-widest border-b-2 transition-colors ${
            pathname === t.href
              ? 'border-ink text-ink'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
