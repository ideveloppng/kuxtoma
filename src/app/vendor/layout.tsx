'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Poppins } from 'next/font/google';

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] });
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore } from '../../lib/firestore';
import type { Store } from '../../lib/types';
import toast from 'react-hot-toast';
import WhatsAppWidget from '../../components/WhatsAppWidget';
import PageLoader from '../../components/PageLoader';
import TabBar, { tabRoutes } from '../../components/vendor/TabBar';
import MobileHeader from '../../components/vendor/MobileHeader';
import NotificationBell from '../../components/vendor/NotificationBell';
import ThemeToggle from '../../components/ThemeToggle';

type NavGroup = { label: string; items: { href: string; label: string }[] };

function buildNavGroups(storeType?: string): NavGroup[] {
  const storeGroup: NavGroup = storeType === 'fashion'
    ? {
        label: 'Fashion',
        items: [
          { href: '/vendor',                   label: 'Dashboard' },
          { href: '/vendor/fashion/styles',     label: 'Styles' },
          { href: '/vendor/fashion/categories', label: 'Categories' },
          { href: '/vendor/fashion/template',   label: 'Fabrics & Measurements' },
          { href: '/vendor/fashion/orders',     label: 'Custom Orders' },
          { href: '/vendor/customers',         label: 'Customers' },
        ],
      }
    : storeType === 'salon'
    ? {
        label: 'Salon',
        items: [
          { href: '/vendor',                       label: 'Dashboard' },
          { href: '/vendor/salon/services',        label: 'Services' },
          { href: '/vendor/salon/categories',      label: 'Categories' },
          { href: '/vendor/salon/availability',    label: 'Availability' },
          { href: '/vendor/salon/blocked',         label: 'Blocked Dates' },
          { href: '/vendor/salon/appointments',    label: 'Appointments' },
          { href: '/vendor/customers',             label: 'Customers' },
        ],
      }
    : storeType === 'restaurant'
    ? {
        label: 'Restaurant',
        items: [
          { href: '/vendor',              label: 'Dashboard' },
          { href: '/vendor/products',     label: 'Menu' },
          { href: '/vendor/categories',   label: 'Categories' },
          { href: '/vendor/restaurant',   label: 'Hours & Ordering' },
        ],
      }
    : {
        label: 'Store',
        items: [
          { href: '/vendor',            label: 'Dashboard' },
          { href: '/vendor/products',   label: 'Products' },
          { href: '/vendor/categories', label: 'Categories' },
        ],
      };

  const commerceGroup: NavGroup = storeType === 'fashion' || storeType === 'salon'
    ? { label: 'Commerce', items: [{ href: '/vendor/reviews', label: 'Reviews' }, { href: '/vendor/discounts', label: 'Discounts' }] }
    : { label: 'Commerce', items: [
        { href: '/vendor/orders',    label: 'Orders' },
        ...(storeType === 'restaurant' ? [] : [{ href: '/vendor/returns', label: 'Returns' }]),
        { href: '/vendor/customers', label: 'Customers' },
        { href: '/vendor/reviews',   label: 'Reviews' },
        { href: '/vendor/discounts', label: 'Discounts' },
      ]};

  return [
    storeGroup,
    commerceGroup,
    { label: 'Growth', items: [{ href: '/vendor/analytics', label: 'Analytics' }, { href: '/vendor/referrals', label: 'Referrals' }] },
    { label: 'Account', items: [{ href: '/vendor/plan', label: 'Plan & Billing' }, { href: '/vendor/help', label: 'Help Center' }] },
  ];
}

const SETTINGS_SUB = [
  { href: '/vendor/settings/account',    label: 'Account' },
  { href: '/vendor/settings/profile',    label: 'Profile' },
  { href: '/vendor/settings/social',     label: 'Social' },
  { href: '/vendor/settings/url',        label: 'Store URL' },
  { href: '/vendor/settings/promotions', label: 'Promotions' },
  { href: '/vendor/settings/sections',   label: 'Sections' },
  { href: '/vendor/settings/payment',    label: 'Payment' },
  { href: '/vendor/settings/delivery',   label: 'Delivery' },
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
  const [hasNotifications, setHasNotifications] = useState(false);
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
      .then((orders) => setHasNotifications(orders.some((o) => o.status === 'pending_payment')))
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
  const navFlat = navGroups.flatMap((g) => g.items);
  const currentLabel = isSettingsOpen
    ? 'Settings'
    : pathname === '/vendor/notifications'
    ? 'Notifications'
    : navFlat.find((n) => n.href === pathname)?.label ?? 'Vendor Portal';

  const isTabRoute = tabRoutes(storeType).some((r) => r.href === pathname);
  const mobileBackHref = isSettingsOpen ? '/vendor/settings' : '/vendor';

  return (
    <div className={`${poppins.className} vendor-shell staff-ui flex h-screen bg-soft overflow-hidden`}>

      {/* Sidebar — desktop only; mobile uses the bottom tab bar / mobile header instead */}
      <aside className="hidden lg:flex relative z-auto w-72 bg-deep flex-col flex-shrink-0">
        <div className="flex items-center justify-between px-5 border-b border-white/10 flex-shrink-0 py-4 min-h-[72px]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 flex-shrink-0 relative overflow-hidden bg-white/10">
              {store?.logoUrl ? (
                <Image src={store.logoUrl} alt={store.name} fill className="object-cover" />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white">
                  {(store?.name ?? profile.displayName ?? '??').slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate leading-tight">
                {store?.name ?? profile.displayName}
              </p>
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mt-0.5">
                Vendor Portal
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 py-3 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="px-4 pt-4 pb-1 text-[9px] font-bold tracking-widest text-white/25 uppercase">{group.label}</p>
              {group.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center px-4 py-3 mx-2 text-[13px] font-bold tracking-widest transition-colors ${
                      active ? 'bg-white text-deep' : 'text-white/50 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}

          {/* Settings — expandable */}
          <div>
            <p className="px-4 pt-4 pb-1 text-[9px] font-bold tracking-widest text-white/25 uppercase">Account</p>
            <Link
              href="/vendor/settings/profile"
              className={`flex items-center justify-between px-4 py-3 mx-2 text-[13px] font-bold tracking-widest transition-colors ${
                isSettingsOpen ? 'bg-white text-deep' : 'text-white/50 hover:text-white hover:bg-white/10'
              }`}
            >
              <span>Settings</span>
              <span className="text-[10px]">{isSettingsOpen ? '▾' : '▸'}</span>
            </Link>
            {isSettingsOpen && (
              <div className="mt-0.5 mb-1">
                {SETTINGS_SUB.map((sub) => {
                  const active = pathname === sub.href;
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      className={`flex items-center pl-8 pr-4 py-2 mx-2 text-[12px] font-bold tracking-widest transition-colors ${
                        active ? 'bg-white text-deep' : 'text-white/40 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {sub.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        <div className="px-4 py-5 border-t border-white/10 flex-shrink-0">
          <p className="px-4 text-[10px] text-white/40 mb-2 truncate">{profile.email}</p>
          <button
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full text-left px-4 py-3 text-[13px] font-bold tracking-widest text-white/50 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {signingOut ? 'Signing Out…' : 'Sign Out'}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Desktop-only top bar */}
        <header className="hidden lg:flex h-16 bg-page border-b border-hairline items-center justify-between px-8 flex-shrink-0">
          <h1 className="text-[10px] font-bold uppercase tracking-widest text-muted">
            {currentLabel}
          </h1>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <NotificationBell hasNew={hasNotifications} variant="light" />
          </div>
        </header>

        {/* Mobile-only top bar — stack pages only; tab pages render their own hero */}
        {!isTabRoute && <MobileHeader title={currentLabel} backHref={mobileBackHref} />}

        {/* Store-not-set-up popup */}
        {storeLoaded && !store && showStorePopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-deep/50" onClick={() => setShowStorePopup(false)} />
            <div className="relative w-full max-w-md bg-page border-t-4 border-danger shadow-2xl">
              <button
                onClick={() => setShowStorePopup(false)}
                className="absolute top-4 right-4 text-muted hover:text-ink transition-colors"
                aria-label="Close"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>

              <div className="px-6 pt-6 pb-2">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 bg-danger-strong flex items-center justify-center flex-shrink-0">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-danger-strong">Store Not Set Up</p>
                </div>
                <p className="text-sm text-muted leading-relaxed">
                  Your store is not live yet. Complete your store setup to start receiving orders and reach customers.
                </p>
              </div>

              <div className="px-6 py-5 flex items-center gap-3">
                <Link
                  href="/vendor/settings/profile"
                  onClick={() => setShowStorePopup(false)}
                  className="bg-danger-strong text-page px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-danger-strong transition-colors"
                >
                  Setup Store →
                </Link>
                <button
                  onClick={() => setShowStorePopup(false)}
                  className="text-[10px] font-bold uppercase tracking-widest text-muted hover:text-ink transition-colors"
                >
                  Later
                </button>
              </div>
            </div>
          </div>
        )}

        <main className={`flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 lg:px-10 py-6 sm:py-8 ${isTabRoute ? 'pb-28 lg:pb-8' : 'pb-8'}`}>
          {profile && !profile.emailVerified && (
            <div className="mb-6 border border-warning/30 bg-warning/10 rounded-xl lg:rounded-none px-4 py-3 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <svg className="flex-shrink-0 mt-0.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#92400E" strokeWidth="2">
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
                  className="w-full sm:w-32 border border-warning/45 rounded-lg lg:rounded-none px-3 py-1.5 text-base font-bold text-center tracking-[0.3em] bg-page text-warning-strong placeholder:text-warning focus:outline-none focus:border-warning transition-colors"
                />
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="submit"
                    disabled={verifyingCode || verifyCode.length !== 6}
                    className="text-[10px] font-bold uppercase tracking-widest text-page bg-warning-strong hover:bg-warning-strong rounded-lg lg:rounded-none px-3 py-1.5 transition-colors disabled:opacity-50"
                  >
                    {verifyingCode ? 'Verifying…' : 'Verify'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendingVerification}
                    className="text-[10px] font-bold uppercase tracking-widest text-warning-strong hover:text-warning-strong border border-warning/45 rounded-lg lg:rounded-none px-3 py-1.5 transition-colors disabled:opacity-50"
                  >
                    {resendingVerification ? 'Sending…' : 'Resend code'}
                  </button>
                </div>
              </form>
            </div>
          )}
          {children}
          <WhatsAppWidget liftForMobileTabBar={isTabRoute} />
        </main>

        {isTabRoute && (
          <div className="lg:hidden">
            <TabBar storeType={storeType} />
          </div>
        )}
      </div>
    </div>
  );
}
