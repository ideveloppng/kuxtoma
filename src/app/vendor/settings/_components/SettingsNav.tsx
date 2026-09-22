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
    <div className="ui-round -mx-4 mb-6 overflow-x-auto scrollbar-hide px-4 sm:mx-0 sm:px-0">
      <div role="tablist" aria-label="Settings" className="flex w-max gap-2">
        {SETTINGS_TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            role="tab"
            aria-selected={pathname === t.href}
            className={`flex-shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-[0.8125rem] font-medium transition-colors ${
              pathname === t.href
                ? 'border-ink bg-ink text-page'
                : 'border-hairline bg-page text-muted hover:border-ink hover:text-ink'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
