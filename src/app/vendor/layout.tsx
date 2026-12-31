'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore } from '../../lib/firestore';
import type { Store } from '../../lib/types';
import toast from 'react-hot-toast';
import WhatsAppWidget from '../../components/WhatsAppWidget';
import PageLoader from '../../components/PageLoader';
import TabBar, { tabRoutes } from '../../components/vendor/TabBar';
import NotificationBell from '../../components/vendor/NotificationBell';
import DashShell, { type NavGroup } from '../../components/dash/DashShell';
import {
  IconBan, IconBarChart, IconBox, IconCalendar, IconClock, IconCreditCard, IconGrid, IconHelpCircle, IconHome, IconOrders,
  IconPalette, IconRotateLeft, IconScissors, IconSettings, IconShare, IconStar, IconTag, IconUsers, IconUtensils,
} from '../../components/vendor/icons';

function buildNavGroups(storeType?: string): NavGroup[] {
  const storeGroup: NavGroup = storeType === 'fashion'
    ? {
        label: 'Fashion',
        items: [
          { href: '/vendor', label: 'Dashboard', icon: <IconHome /> },
          { href: '/vendor/fashion/styles', label: 'Styles', icon: <IconPalette /> },
          { href: '/vendor/fashion/categories', label: 'Categories', icon: <IconGrid /> },
          { href: '/vendor/fashion/template', label: 'Fabrics & Measurements', icon: <IconScissors /> },
          { href: '/vendor/fashion/orders', label: 'Custom Orders', icon: <IconOrders /> },
          { href: '/vendor/customers', label: 'Customers', icon: <IconUsers /> },
        ],
      }
    : storeType === 'salon'
    ? {
        label: 'Salon',
        items: [
          { href: '/vendor', label: 'Dashboard', icon: <IconHome /> },
          { href: '/vendor/salon/services', label: 'Services', icon: <IconScissors /> },
          { href: '/vendor/salon/categories', label: 'Categories', icon: <IconGrid /> },
          { href: '/vendor/salon/availability', label: 'Availability', icon: <IconClock /> },
          { href: '/vendor/salon/blocked', label: 'Blocked Dates', icon: <IconBan /> },
          { href: '/vendor/salon/appointments', label: 'Appointments', icon: <IconCalendar /> },
          { href: '/vendor/customers', label: 'Customers', icon: <IconUsers /> },
        ],
      }
    : storeType === 'restaurant'
    ? {
        label: 'Restaurant',
        items: [
          { href: '/vendor', label: 'Dashboard', icon: <IconHome /> },
          { href: '/vendor/products', label: 'Menu', icon: <IconUtensils />, under: '/vendor/products/' },
          { href: '/vendor/categories', label: 'Categories', icon: <IconGrid /> },
          { href: '/vendor/restaurant', label: 'Hours & Ordering', icon: <IconClock /> },
        ],
      }
    : {
        label: 'Store',
        items: [
          { href: '/vendor', label: 'Dashboard', icon: <IconHome /> },
          { href: '/vendor/products', label: 'Products', icon: <IconBox />, under: '/vendor/products/' },
          { href: '/vendor/categories', label: 'Categories', icon: <IconGrid /> },
        ],
      };

  const commerceGroup: NavGroup = storeType === 'fashion' || storeType === 'salon'
    ? { label: 'Commerce', items: [{ href: '/vendor/reviews', label: 'Reviews', icon: <IconStar /> }, { href: '/vendor/discounts', label: 'Discounts', icon: <IconTag /> }] }
    : { label: 'Commerce', items: [
        { href: '/vendor/orders', label: 'Orders', icon: <IconOrders /> },
        ...(storeType === 'restaurant' ? [] : [{ href: '/vendor/returns', label: 'Returns', icon: <IconRotateLeft /> }]),
        { href: '/vendor/customers', label: 'Customers', icon: <IconUsers /> },
        { href: '/vendor/reviews', label: 'Reviews', icon: <IconStar /> },
        { href: '/vendor/discounts', label: 'Discounts', icon: <IconTag /> },
      ]};

  return [
    storeGroup,
    commerceGroup,
    { label: 'Growth', items: [{ href: '/vendor/analytics', label: 'Analytics', icon: <IconBarChart /> }, { href: '/vendor/referrals', label: 'Referrals', icon: <IconShare /> }] },
    { label: 'Account', items: [{ href: '/vendor/plan', label: 'Plan & Billing', icon: <IconCreditCard />, under: '/vendor/plan' }, { href: '/vendor/help', label: 'Help Center', icon: <IconHelpCircle /> }, { href: '/vendor/settings/profile', label: 'Settings', icon: <IconSettings />, under: '/vendor/settings' }] },
  ];
}

const SETTINGS_PAGES = [
  { href: '/vendor/settings/account', label: 'Account and password' },
  { href: '/vendor/settings/profile', label: 'Store profile' },
  { href: '/vendor/settings/template', label: 'Website template' },
  { href: '/vendor/settings/branding', label: 'Website branding' },
  { href: '/vendor/settings/social', label: 'Social links' },
  { href: '/vendor/settings/url', label: 'Store URL and domain' },
  { href: '/vendor/settings/promotions', label: 'Promotions and banners' },
  { href: '/vendor/settings/sections', label: 'Storefront sections' },
  { href: '/vendor/settings/payment', label: 'Payment settings' },
  { href: '/vendor/settings/delivery', label: 'Delivery fees' },
];

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, signOut, refreshProfile } = useAuth();
  const pathname = usePathname();
  const router   = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [storeLoaded, setStoreLoaded] = useState(false);
  const [showStorePopup, setShowStorePopup] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (user && profile?.role === 'vendor') {
      getStoreByVendorId(user.uid)
        .then((s) => { setStore(s); setStoreLoaded(true); if (!s) setShowStorePopup(true); })
        .catch(() => { setStoreLoaded(true); });
    }
  }, [user, profile]);

  useEffect(() => {
    if (!store) return;
    getOrdersForStore(store.id)
      .then((orders) => setWaiting(orders.filter((o) => o.status === 'pending_payment').length))
      .catch(() => {});
  }, [store]);

  const isRegisterPage = pathname === '/vendor/register';
  const isSettingsOpen = pathname.startsWith('/vendor/settings');

  useEffect(() => {
    if (loading || isRegisterPage) return;

    if (!user) {
      router.replace('/vendor/register');
      return;
    }

    if (profile === null) {
      // Keep the user signed in so the register page can detect their uid and
      // offer a recovery flow (resend code, complete registration).
      router.replace('/vendor/register?recover=1');
      return;
    }

    if (profile.role !== 'vendor') {
      toast.error('This account is not a vendor account.');
      signOut();
      router.replace('/vendor/register');
    }
  }, [user, profile, loading, router, isRegisterPage, signOut]);

  if (isRegisterPage) return <>{children}</>;

  if (loading || !user || profile?.role !== 'vendor') {
    return (
      <div className="min-h-screen bg-soft flex items-center justify-center">
        <PageLoader />
      </div>
    );
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    await signOut();
    toast.success('Signed out');
    router.push('/');
  }

  async function handleResendVerification() {
    if (!user) return;
    setResendingVerification(true);
    try {
      await fetch('/api/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: user.uid, email: profile?.email, displayName: profile?.displayName, role: 'vendor' }),
      });
      setVerifyCode('');
      toast.success('Verification code sent. Check your inbox.');
    } catch {
      toast.error('Could not send verification email. Try again.');
    } finally {
      setResendingVerification(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!user || verifyCode.length !== 6) return;
    setVerifyingCode(true);
    try {
      const res = await fetch('/api/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: user.uid, code: verifyCode }),
      });
      if (!res.ok) {
        const { error } = await res.json();
        toast.error(error === 'expired_code' ? 'Code expired. Click "Resend code" to get a new one.' : 'Incorrect code. Please try again.');
        return;
      }
      toast.success('Email verified!');
      setVerifyCode('');
      await refreshProfile();
    } catch {
      toast.error('Verification failed. Please try again.');
    } finally {
      setVerifyingCode(false);
    }
  }

  const storeType = store?.storeType ?? 'storefront';
  const navGroups = buildNavGroups(storeType);
  const isTabRoute = tabRoutes(storeType).some((r) => r.href === pathname);
  const mobileBackHref = isSettingsOpen ? '/vendor/settings' : pathname.startsWith('/vendor/products/') ? '/vendor/products' : '/vendor';

  return (
    <DashShell
      area="vendor-shell"
      home="/vendor"
      name={store?.name ?? profile.displayName ?? 'Your store'}
      portal="Vendor"
      picture={store?.logoUrl}
      groups={navGroups.map((group) => ({
        ...group,
        items: group.items.map((item) => (item.href === '/vendor/orders' ? { ...item, count: waiting } : item)),
      }))}
      morePages={SETTINGS_PAGES}
      email={profile.email}
      onSignOut={handleSignOut}
      signingOut={signingOut}
      extra={<NotificationBell hasNew={waiting > 0} />}
      tabBar={isTabRoute ? <TabBar storeType={storeType} /> : undefined}
      back={isTabRoute ? undefined : mobileBackHref}
    >
        {/* Store-not-set-up popup */}
        {storeLoaded && !store && showStorePopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="modal-scrim absolute inset-0 bg-deep/50" onClick={() => setShowStorePopup(false)} />
            <div className="modal-panel relative w-full max-w-md rounded-ui border-t-4 border-danger bg-page" role="alertdialog" aria-modal="true" aria-labelledby="store-popup-title">
              <button
                onClick={() => setShowStorePopup(false)}
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-soft hover:text-ink"
                aria-label="Close"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>

              <div className="px-6 pt-6 pb-2">
                <div className="mb-3 flex items-center gap-3">
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-danger-strong">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                  </div>
                  <p id="store-popup-title" className="text-lg font-medium tracking-tight text-ink">Your store isn&apos;t set up yet</p>
                </div>
                <p className="text-sm leading-relaxed text-muted">
                  Complete your store setup to start receiving orders and reach customers.
                </p>
              </div>

              <div className="flex items-center gap-3 px-6 py-5">
                <Link
                  href="/vendor/settings/profile"
                  onClick={() => setShowStorePopup(false)}
                  className="btn btn-primary btn-md flex-1"
                >
                  <span className="btn-label">Set Up Store</span>
                </Link>
                <button
                  onClick={() => setShowStorePopup(false)}
                  className="text-[0.8125rem] font-medium text-muted transition-colors hover:text-ink"
                >
                  Later
                </button>
              </div>
            </div>
          </div>
        )}

          {profile && !profile.emailVerified && (
            <div className="mb-6 flex flex-col gap-3 rounded-ui border border-warning/30 bg-warning/10 px-4 py-3">
              <div className="flex items-start gap-3">
                <svg className="flex-shrink-0 mt-0.5 text-warning-strong" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <p className="text-[12px] text-warning-strong leading-relaxed">
                  <strong>Verify your email address.</strong> Enter the 6-digit code sent to <span className="font-mono">{profile.email}</span> below.
                </p>
              </div>
              <form onSubmit={handleVerifyCode} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 pl-7">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full rounded-ui border border-warning/45 bg-page px-3 py-1.5 text-center text-base font-medium tracking-[0.3em] text-warning-strong tnum placeholder:text-warning focus:border-warning focus:outline-none sm:w-32"
                />
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="submit"
                    disabled={verifyingCode || verifyCode.length !== 6}
                    className="rounded-full bg-warning-strong px-4 py-1.5 text-[0.75rem] font-medium text-page transition-colors hover:opacity-90 disabled:opacity-50"
                  >
                    {verifyingCode ? 'Verifying…' : 'Verify'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendingVerification}
                    className="rounded-full border border-warning/45 px-4 py-1.5 text-[0.75rem] font-medium text-warning-strong transition-colors hover:bg-warning/10 disabled:opacity-50"
                  >
                    {resendingVerification ? 'Sending…' : 'Resend code'}
                  </button>
                </div>
              </form>
            </div>
          )}
      {children}
      <WhatsAppWidget liftForMobileTabBar={isTabRoute} />
    </DashShell>
  );
}
