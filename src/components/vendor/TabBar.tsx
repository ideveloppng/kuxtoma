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
    { key: 'products', href: MIDDLE_TAB[storeType].href, label: MIDDLE_TAB[storeType].label, icon: MIDDLE_TAB[storeType].icon },
    { key: 'analytics',href: '/vendor/analytics',  label: 'Analytics', icon: <IconBarChart size={22} /> },
    { key: 'more',     href: '/vendor/settings',   label: 'More',      icon: <IconGrid size={22} /> },
  ];
}

export default function TabBar({ storeType = 'storefront' }: { storeType?: StoreType }) {
  const pathname = usePathname();
  const routes = tabRoutes(storeType);

  return (
    <nav aria-label="Main" className="kd-tabs">
      {routes.map((route) => (
        <Link key={route.key} href={route.href} aria-current={pathname === route.href ? 'page' : undefined}>
          {route.icon}
          {route.label}
        </Link>
      ))}
    </nav>
  );
}
