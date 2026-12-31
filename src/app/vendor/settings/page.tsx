'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId } from '../../../lib/firestore';
import { useSubscriptions } from '../../../lib/useSubscriptions';
import type { Store } from '../../../lib/types';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../components/ConfirmProvider';
import ThemeToggle from '../../../components/ThemeToggle';
import {
  IconUser, IconStorefront, IconLink, IconWallet, IconTruck, IconMegaphone, IconLayers,
  IconInstagram, IconHelpCircle, IconShield, IconFileText, IconLogOut, IconUserX,
  IconChevronRight, IconTag, IconUsers, IconStar, IconRotateLeft, IconGrid, IconPalette,
  IconScissors, IconOrders, IconCalendar, IconClock, IconBan, IconShare, IconCreditCard, IconUtensils,
} from '../../../components/vendor/icons';

const PLAN_COLOR: Record<string, string> = {
  starter: '#8E8E93',
  growth: '#6B6CF4',
  premium: '#F59E0B',
  enterprise: '#10B981',
};

function getInitials(name: string): string {
  return name.split(' ').slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();
}

type MenuItem = { label: string; href: string; icon: React.ReactNode };

function Row({ item, last }: { item: MenuItem; last: boolean }) {
  return (
    <Link
      href={item.href}
      className={`flex items-center px-4 py-3.5 ${last ? '' : 'border-b border-hairline'}`}
    >
      <span className="mr-3.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-soft text-ink">
        {item.icon}
      </span>
      <span className="flex-1 text-[0.875rem] font-medium text-ink">{item.label}</span>
      <IconChevronRight size={14} className="text-muted" />
    </Link>
  );
}

export default function VendorSettingsIndex() {
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const confirmDialog = useConfirm();
  const subscriptionsOn = useSubscriptions();
  const [store, setStore] = useState<Store | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    // Desktop has no hub UI for this route — the sidebar links straight to
    // /vendor/settings/profile, so only a direct visit lands here.
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) {
      router.replace('/vendor/settings/profile');
    }
  }, [router]);

  useEffect(() => {
    if (user) getStoreByVendorId(user.uid).then(setStore);
  }, [user]);

  const displayName = profile?.displayName ?? 'Vendor';
  const plan = store?.plan ?? 'starter';
  const planLabel = subscriptionsOn === false ? 'All features' : plan.charAt(0).toUpperCase() + plan.slice(1);
  const planColor = PLAN_COLOR[plan] ?? '#8E8E93';
  const storeType = store?.storeType ?? 'storefront';

  const storeSection: { title: string; items: MenuItem[] } =
    storeType === 'fashion'
      ? {
          title: 'Fashion',
          items: [
            { label: 'Styles', href: '/vendor/fashion/styles', icon: <IconPalette size={18} /> },
            { label: 'Categories', href: '/vendor/fashion/categories', icon: <IconGrid size={18} /> },
            { label: 'Fabrics & Measurements', href: '/vendor/fashion/template', icon: <IconScissors size={18} /> },
            { label: 'Custom Orders', href: '/vendor/fashion/orders', icon: <IconOrders size={18} /> },
            { label: 'Customers', href: '/vendor/customers', icon: <IconUsers size={18} /> },
          ],
        }
      : storeType === 'salon'
      ? {
          title: 'Salon',
          items: [
            { label: 'Services', href: '/vendor/salon/services', icon: <IconScissors size={18} /> },
            { label: 'Categories', href: '/vendor/salon/categories', icon: <IconGrid size={18} /> },
            { label: 'Appointments', href: '/vendor/salon/appointments', icon: <IconCalendar size={18} /> },
            { label: 'Availability', href: '/vendor/salon/availability', icon: <IconClock size={18} /> },
            { label: 'Blocked Dates', href: '/vendor/salon/blocked', icon: <IconBan size={18} /> },
            { label: 'Customers', href: '/vendor/customers', icon: <IconUsers size={18} /> },
          ],
        }
      : storeType === 'restaurant'
      ? {
          title: 'Restaurant',
          items: [
            { label: 'Menu', href: '/vendor/products', icon: <IconUtensils size={18} /> },
            { label: 'Categories', href: '/vendor/categories', icon: <IconGrid size={18} /> },
            { label: 'Hours & Ordering', href: '/vendor/restaurant', icon: <IconClock size={18} /> },
            { label: 'Discounts', href: '/vendor/discounts', icon: <IconTag size={18} /> },
            { label: 'Customers', href: '/vendor/customers', icon: <IconUsers size={18} /> },
            { label: 'Reviews', href: '/vendor/reviews', icon: <IconStar size={18} /> },
          ],
        }
      : {
          title: 'Store',
          items: [
            { label: 'Categories', href: '/vendor/categories', icon: <IconGrid size={18} /> },
            { label: 'Discounts', href: '/vendor/discounts', icon: <IconTag size={18} /> },
            { label: 'Customers', href: '/vendor/customers', icon: <IconUsers size={18} /> },
            { label: 'Reviews', href: '/vendor/reviews', icon: <IconStar size={18} /> },
            { label: 'Returns', href: '/vendor/returns', icon: <IconRotateLeft size={18} /> },
          ],
        };

  const SECTIONS: { title: string; items: MenuItem[] }[] = [
    storeSection,
    {
      title: 'Growth',
      items: [
        { label: 'Referrals', href: '/vendor/referrals', icon: <IconShare size={18} /> },
        { label: 'Plan & Billing', href: '/vendor/plan', icon: <IconCreditCard size={18} /> },
      ],
    },
    {
      title: 'Settings',
      items: [
        { label: 'My Account', href: '/vendor/settings/account', icon: <IconUser size={18} /> },
        { label: 'Profile & Store', href: '/vendor/settings/profile', icon: <IconStorefront size={18} /> },
        { label: 'Store URL', href: '/vendor/settings/url', icon: <IconLink size={18} /> },
        { label: 'Payment Methods', href: '/vendor/settings/payment', icon: <IconWallet size={18} /> },
        { label: 'Delivery Zones', href: '/vendor/settings/delivery', icon: <IconTruck size={18} /> },
        { label: 'Promotions', href: '/vendor/settings/promotions', icon: <IconMegaphone size={18} /> },
        { label: 'Website Template', href: '/vendor/settings/template', icon: <IconPalette size={18} /> },
        { label: 'Website Branding', href: '/vendor/settings/branding', icon: <IconPalette size={18} /> },
        { label: 'Store Sections', href: '/vendor/settings/sections', icon: <IconLayers size={18} /> },
        { label: 'Social Links', href: '/vendor/settings/social', icon: <IconInstagram size={18} /> },
        { label: 'Help Center', href: '/vendor/help', icon: <IconHelpCircle size={18} /> },
      ],
    },
    {
      title: 'Legal',
      items: [
        { label: 'Privacy Policy', href: '/legal/privacy', icon: <IconShield size={18} /> },
        { label: 'Terms of Service', href: '/legal/terms', icon: <IconFileText size={18} /> },
      ],
    },
  ];

  async function handleSignOut() {
    if (signingOut) return;
    const ok = await confirmDialog({ title: 'Sign Out', message: 'Are you sure you want to sign out?', confirmLabel: 'Sign Out', destructive: true });
    if (!ok) return;
    setSigningOut(true);
    await signOut();
    toast.success('Signed out');
    router.push('/');
  }

  async function handleDeleteAccount() {
    const step1 = await confirmDialog({
      title: 'Delete Account',
      message: 'This will permanently delete your account, store, all products, and all order history. This cannot be undone.',
      confirmLabel: 'Continue',
      destructive: true,
    });
    if (!step1) return;
    const step2 = await confirmDialog({
      title: 'Final Confirmation',
      message: 'Are you absolutely sure? All your data will be permanently erased.',
      confirmLabel: 'Yes, Delete Everything',
      destructive: true,
    });
    if (!step2) return;
    toast.error('Account deletion isn’t available yet, contact support to delete your account.');
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="pb-6">
        <div className="flex items-center gap-3.5">
          <span className="flex h-[58px] w-[58px] flex-shrink-0 items-center justify-center rounded-full bg-accent text-lg font-medium text-white">
            {getInitials(displayName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xl font-medium tracking-tight text-ink">{displayName}</p>
            <p className="mt-0.5 truncate text-[0.8125rem] text-muted">{store?.name ?? 'Your Store'}</p>
          </div>
          <span
            className="flex-shrink-0 rounded-full px-3 py-1.5 text-[0.6875rem] font-medium"
            style={{ backgroundColor: `${planColor}1a`, border: `1px solid ${planColor}44`, color: planColor }}
          >
            {planLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-5 pb-6">
        {SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="field-label mb-2 ml-1">{section.title}</p>
            <div className="overflow-hidden rounded-ui border border-hairline bg-page">
              {section.items.map((item, i) => (
                <Row key={item.label} item={item} last={i === section.items.length - 1} />
              ))}
            </div>
          </div>
        ))}

        <div>
          <p className="field-label mb-2 ml-1">Appearance</p>
          <div className="flex items-center overflow-hidden rounded-ui border border-hairline bg-page px-4 py-1.5">
            <span className="flex-1 text-[0.875rem] font-medium text-ink">Light or dark theme</span>
            <ThemeToggle />
          </div>
        </div>

        <div>
          <p className="field-label mb-2 ml-1">Account</p>
          <div className="overflow-hidden rounded-ui border border-hairline bg-page">
            <button onClick={handleSignOut} disabled={signingOut} className="flex w-full items-center border-b border-hairline px-4 py-3.5 disabled:opacity-50">
              <span className="mr-3.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
                <IconLogOut size={18} />
              </span>
              <span className="flex-1 text-left text-[0.875rem] font-medium text-danger">{signingOut ? 'Signing Out…' : 'Sign Out'}</span>
              <IconChevronRight size={14} className="text-muted" />
            </button>
            <button onClick={handleDeleteAccount} className="flex w-full items-center px-4 py-3.5">
              <span className="mr-3.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
                <IconUserX size={18} />
              </span>
              <span className="flex-1 text-left">
                <span className="block text-[0.875rem] font-medium text-danger">Delete Account</span>
                <span className="mt-0.5 block text-[0.75rem] text-muted">Permanently erase your account and all data</span>
              </span>
              <IconChevronRight size={14} className="text-muted" />
            </button>
          </div>
        </div>

        <p className="mt-1 text-center text-[0.75rem] text-muted">Kuxtoma v1.0.0</p>
      </div>
    </div>
  );
}
