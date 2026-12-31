'use client';
import { IconCreditCard, IconGlobe, IconLayers, IconMegaphone, IconPalette, IconShare, IconStorefront, IconTruck, IconUser } from '../../../../components/vendor/icons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const SETTINGS_TABS = [
  { href: '/vendor/settings/account',    label: 'Account', Icon: IconUser },
  { href: '/vendor/settings/profile',    label: 'Profile', Icon: IconStorefront },
  { href: '/vendor/settings/template',   label: 'Template', Icon: IconPalette },
  { href: '/vendor/settings/branding',   label: 'Branding', Icon: IconPalette },
  { href: '/vendor/settings/social',     label: 'Social', Icon: IconShare },
  { href: '/vendor/settings/url',        label: 'Store URL', Icon: IconGlobe },
  { href: '/vendor/settings/promotions', label: 'Promotions', Icon: IconMegaphone },
  { href: '/vendor/settings/sections',   label: 'Sections', Icon: IconLayers },
  { href: '/vendor/settings/payment',    label: 'Payment', Icon: IconCreditCard },
  { href: '/vendor/settings/delivery',   label: 'Delivery', Icon: IconTruck },
];

export default function SettingsNav() {
  const pathname = usePathname();
  return (
    <div className="kd-setnav ui-round -mx-4 mb-6 overflow-x-auto scrollbar-hide px-4 sm:mx-0 sm:px-0">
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
            <t.Icon size={18} /> {t.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
