'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId } from '../../../lib/firestore';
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
      className={`flex items-center px-4 py-3.5 ${last ? '' : 'border-b border-surface'}`}
    >
      <span className="w-9 h-9 rounded-xl bg-surface flex items-center justify-center text-ink mr-3.5 flex-shrink-0">
        {item.icon}
      </span>
      <span className="flex-1 text-[14px] font-semibold text-ink">{item.label}</span>
      <IconChevronRight size={14} className="text-muted" />
    </Link>
  );
}

export default function VendorSettingsIndex() {
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const confirmDialog = useConfirm();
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
  const planLabel = plan.charAt(0).toUpperCase() + plan.slice(1);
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
    toast.error('Account deletion isn’t available yet — contact support to delete your account.');
  }

  return (
    <div className="lg:hidden -mx-4 -mt-6">
      <div className="bg-panel-dark px-5 pt-6 pb-8">
        <div className="flex items-center gap-3.5">
          <span className="w-[58px] h-[58px] rounded-full bg-accent flex items-center justify-center text-white font-extrabold text-lg flex-shrink-0">
            {getInitials(displayName)}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xl font-extrabold truncate">{displayName}</p>
            <p className="text-white/50 text-[13px] mt-0.5 truncate">{store?.name ?? 'Your Store'}</p>
          </div>
          <span
            className="px-3 py-1.5 rounded-full text-[11px] font-bold flex-shrink-0"
            style={{ backgroundColor: `${planColor}22`, border: `1px solid ${planColor}44`, color: planColor }}
          >
            {planLabel}
          </span>
        </div>
      </div>

      <div className="bg-surface rounded-t-[28px] -mt-0 pt-5 px-4 pb-6 flex flex-col gap-5">
        {SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="text-muted text-[11px] font-bold uppercase tracking-wide mb-2 ml-1">{section.title}</p>
            <div className="bg-page rounded-xl overflow-hidden">
              {section.items.map((item, i) => (
                <Row key={item.label} item={item} last={i === section.items.length - 1} />
              ))}
            </div>
          </div>
        ))}

        <div>
          <p className="text-muted text-[11px] font-bold uppercase tracking-wide mb-2 ml-1">Appearance</p>
          <div className="bg-page rounded-xl overflow-hidden flex items-center px-4 py-1.5">
            <span className="flex-1 text-[14px] font-semibold text-ink">Light or dark theme</span>
            <ThemeToggle />
          </div>
        </div>

        <div>
          <p className="text-muted text-[11px] font-bold uppercase tracking-wide mb-2 ml-1">Account</p>
          <div className="bg-page rounded-xl overflow-hidden">
            <button onClick={handleSignOut} disabled={signingOut} className="w-full flex items-center px-4 py-3.5 border-b border-surface disabled:opacity-50">
              <span className="w-9 h-9 rounded-xl bg-danger/10 flex items-center justify-center text-danger mr-3.5 flex-shrink-0">
                <IconLogOut size={18} />
              </span>
              <span className="flex-1 text-[14px] font-semibold text-danger text-left">{signingOut ? 'Signing Out…' : 'Sign Out'}</span>
              <IconChevronRight size={14} className="text-muted" />
            </button>
            <button onClick={handleDeleteAccount} className="w-full flex items-center px-4 py-3.5">
              <span className="w-9 h-9 rounded-xl bg-danger/10 flex items-center justify-center text-danger mr-3.5 flex-shrink-0">
                <IconUserX size={18} />
              </span>
              <span className="flex-1 text-left">
                <span className="block text-[14px] font-semibold text-danger">Delete Account</span>
                <span className="block text-[11px] text-muted mt-0.5">Permanently erase your account and all data</span>
              </span>
              <IconChevronRight size={14} className="text-muted" />
            </button>
          </div>
        </div>

        <p className="text-center text-muted text-[11px] mt-1">Kuxtoma v1.0.0</p>
      </div>
    </div>
  );
}
