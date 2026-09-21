'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { StoreType } from '../../lib/types';
import { IconHome, IconOrders, IconBox, IconPalette, IconScissors, IconUtensils, IconBarChart, IconGrid } from './icons';

const MIDDLE_TAB: Record<StoreType, { label: string; href: string; icon: React.ReactNode }> = {
  storefront: { label: 'Products', href: '/vendor/products',       icon: <IconBox size={22} /> },
  restaurant: { label: 'Menu',     href: '/vendor/products',       icon: <IconUtensils size={22} /> },
  fashion:    { label: 'Styles',   href: '/vendor/fashion/styles', icon: <IconPalette size={22} /> },
  salon:      { label: 'Services', href: '/vendor/salon/services', icon: <IconScissors size={22} /> },
};

export function tabRoutes(storeType: StoreType = 'storefront') {
  return [
    { key: 'home',     href: '/vendor',           label: 'Home',      icon: <IconHome size={22} /> },
    { key: 'orders',   href: '/vendor/orders',     label: 'Orders',    icon: <IconOrders size={22} /> },
    { key: 'products', href: MIDDLE_TAB[storeType].href, label: MIDDLE_TAB[storeType].label, icon: MIDDLE_TAB[storeType].icon, center: true },
    { key: 'analytics',href: '/vendor/analytics',  label: 'Analytics', icon: <IconBarChart size={22} /> },
    { key: 'more',     href: '/vendor/settings',   label: 'More',      icon: <IconGrid size={22} /> },
  ];
}

export default function TabBar({ storeType = 'storefront' }: { storeType?: StoreType }) {
  const pathname = usePathname();
  const routes = tabRoutes(storeType);

  return (
    <nav
      className="fixed left-5 right-5 z-40 flex items-center rounded-[34px] border border-black/[0.08] bg-white/95 backdrop-blur"
      style={{
        bottom: 'calc(16px + env(safe-area-inset-bottom))',
        height: 68,
        boxShadow: '0 8px 24px rgba(0,0,0,0.13)',
      }}
    >
      {routes.map((route) => {
        const focused = pathname === route.href;
        const color = focused ? 'text-accent' : 'text-muted';

        if (route.center) {
          return (
            <Link key={route.key} href={route.href} className="flex-1 flex flex-col items-center justify-center gap-[3px]">
              <span
                className="w-[46px] h-[46px] rounded-full flex items-center justify-center text-white"
                style={{
                  backgroundColor: focused ? '#5A5BE0' : '#6B6CF4',
                  boxShadow: '0 5px 10px rgba(107,108,244,0.4)',
                }}
              >
                {route.icon}
              </span>
              <span className={`text-[10px] font-semibold ${color}`}>{route.label}</span>
            </Link>
          );
        }

        return (
          <Link key={route.key} href={route.href} className={`flex-1 flex flex-col items-center justify-center gap-[3px] ${color}`}>
            {route.icon}
            <span className="text-[10px] font-semibold">{route.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
