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
    <div className="flex flex-wrap gap-1 border-b border-[#E5E5E5] mb-6 pb-0">
      {SETTINGS_TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`px-4 py-2.5 text-[10px] font-bold tracking-widest border-b-2 transition-colors ${
            pathname === t.href
              ? 'border-black text-[#0A0A0A]'
              : 'border-transparent text-[#737373] hover:text-[#0A0A0A]'
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
