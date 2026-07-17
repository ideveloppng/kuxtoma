'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Poppins } from 'next/font/google';

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] });
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId } from '../../lib/firestore';
import type { Store } from '../../lib/types';
import toast from 'react-hot-toast';
import WhatsAppWidget from '../../components/WhatsAppWidget';
import PageLoader from '../../components/PageLoader';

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
        { href: '/vendor/returns',   label: 'Returns' },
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [store, setStore] = useState<Store | null>(null);
  const [storeLoaded, setStoreLoaded] = useState(false);
  const [showStorePopup, setShowStorePopup] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);

  useEffect(() => {
    if (user && profile?.role === 'vendor') {
      getStoreByVendorId(user.uid)
        .then((s) => { setStore(s); setStoreLoaded(true); if (!s) setShowStorePopup(true); })
        .catch(() => { setStoreLoaded(true); });
    }
  }, [user, profile]);

  const isRegisterPage = pathname === '/vendor/register';
  const isSettingsOpen = pathname.startsWith('/vendor/settings');

  // Close sidebar on route change
  useEffect(() => { setSidebarOpen(false); }, [pathname]);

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
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <PageLoader />
      </div>
    );
  }

  async function handleSignOut() {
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

  const navGroups = buildNavGroups(store?.storeType);
  const navFlat = navGroups.flatMap((g) => g.items);
  const currentLabel = pathname.startsWith('/vendor/settings')
    ? 'Settings'
    : navFlat.find((n) => n.href === pathname)?.label ?? 'Vendor Portal';

  return (
    <div className={`${poppins.className} flex h-screen bg-[#F5F5F5] overflow-hidden`}>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — fixed drawer on mobile, in-flow on desktop */}
      <aside
        className={`
          fixed lg:relative inset-y-0 left-0 z-50 lg:z-auto
          w-72 bg-black flex flex-col flex-shrink-0
          transition-transform duration-[220ms] ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="flex items-center justify-between px-5 border-b border-white/10 flex-shrink-0 py-4 min-h-[72px]">
          <div className="flex items-center gap-3 min-w-0">
            {/* Logo or initials avatar */}
            <div className="w-10 h-10 flex-shrink-0 relative overflow-hidden bg-white/10">
              {store?.logoUrl ? (
                <Image src={store.logoUrl} alt={store.name} fill className="object-cover" />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white">
                  {(store?.name ?? profile.displayName ?? '??').slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            {/* Store name */}
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate leading-tight">
                {store?.name ?? profile.displayName}
              </p>
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mt-0.5">
                Vendor Portal
              </p>
            </div>
          </div>
          {/* Close — mobile only */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-white/40 hover:text-white transition-colors p-1 flex-shrink-0"
            aria-label="Close menu"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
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
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center px-4 py-3 mx-2 text-[13px] font-bold tracking-widest transition-colors rounded-none ${
                      active ? 'bg-white text-black' : 'text-white/50 hover:text-white hover:bg-white/10'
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
            {/* Settings toggle */}
            <Link
              href="/vendor/settings/profile"
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center justify-between px-4 py-3 mx-2 text-[13px] font-bold tracking-widest transition-colors rounded-none ${
                isSettingsOpen ? 'bg-white text-black' : 'text-white/50 hover:text-white hover:bg-white/10'
              }`}
            >
              <span>Settings</span>
              <span className="text-[10px]">{isSettingsOpen ? '▾' : '▸'}</span>
            </Link>
            {/* Sub-links */}
            {isSettingsOpen && (
              <div className="mt-0.5 mb-1">
                {SETTINGS_SUB.map((sub) => {
                  const active = pathname === sub.href;
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center pl-8 pr-4 py-2 mx-2 text-[12px] font-bold tracking-widest transition-colors ${
                        active ? 'bg-white text-black' : 'text-white/40 hover:text-white hover:bg-white/10'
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
            className="w-full text-left px-4 py-3 text-[13px] font-bold tracking-widest text-white/50 hover:text-white hover:bg-white/10 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="h-16 bg-white border-b border-[#E5E5E5] flex items-center justify-between px-4 sm:px-8 flex-shrink-0">
          <div className="flex items-center gap-3">
            {/* Hamburger — mobile only */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-8 h-8 flex flex-col items-center justify-center gap-[5px]"
              aria-label="Open menu"
            >
              <span className="block w-5 h-[1.5px] bg-[#0A0A0A]" />
              <span className="block w-5 h-[1.5px] bg-[#0A0A0A]" />
              <span className="block w-5 h-[1.5px] bg-[#0A0A0A]" />
            </button>
            <h1 className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
              {currentLabel}
            </h1>
          </div>
          {/* Mobile: store logo or name */}
          <div className="lg:hidden flex items-center">
            {store?.logoUrl ? (
              <div className="w-7 h-7 relative overflow-hidden border border-[#E5E5E5]">
                <Image src={store.logoUrl} alt={store.name} fill className="object-cover" />
              </div>
            ) : (
              <span className="text-[11px] font-bold tracking-tight text-[#0A0A0A] truncate max-w-[120px]">
                {store?.name ?? profile.displayName}
              </span>
            )}
          </div>
        </header>

        {/* Store-not-set-up popup */}
        {storeLoaded && !store && showStorePopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/50" onClick={() => setShowStorePopup(false)} />
            <div className="relative w-full max-w-md bg-white border-t-4 border-red-600 shadow-2xl">
              {/* Close button */}
              <button
                onClick={() => setShowStorePopup(false)}
                className="absolute top-4 right-4 text-[#737373] hover:text-[#0A0A0A] transition-colors"
                aria-label="Close"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>

              <div className="px-6 pt-6 pb-2">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 bg-red-600 flex items-center justify-center flex-shrink-0">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-red-600">Store Not Set Up</p>
                </div>
                <p className="text-sm text-[#737373] leading-relaxed">
                  Your store is not live yet. Complete your store setup to start receiving orders and reach customers.
                </p>
              </div>

              <div className="px-6 py-5 flex items-center gap-3">
                <Link
                  href="/vendor/settings/profile"
                  onClick={() => setShowStorePopup(false)}
                  className="bg-red-600 text-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-red-700 transition-colors"
                >
                  Setup Store →
                </Link>
                <button
                  onClick={() => setShowStorePopup(false)}
                  className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                >
                  Later
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 lg:px-10 py-6 sm:py-8">
          {profile && !profile.emailVerified && (
            <div className="mb-6 border border-amber-200 bg-amber-50 px-4 py-3 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <svg className="flex-shrink-0 mt-0.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#92400E" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <p className="text-[12px] text-amber-800 leading-relaxed">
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
                  className="w-full sm:w-32 border border-amber-300 px-3 py-1.5 text-base font-bold text-center tracking-[0.3em] bg-white text-amber-900 placeholder:text-amber-300 focus:outline-none focus:border-amber-600 transition-colors"
                />
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="submit"
                    disabled={verifyingCode || verifyCode.length !== 6}
                    className="text-[10px] font-bold uppercase tracking-widest text-white bg-amber-800 hover:bg-amber-900 px-3 py-1.5 transition-colors disabled:opacity-50"
                  >
                    {verifyingCode ? 'Verifying…' : 'Verify'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendingVerification}
                    className="text-[10px] font-bold uppercase tracking-widest text-amber-800 hover:text-amber-900 border border-amber-300 px-3 py-1.5 transition-colors disabled:opacity-50"
                  >
                    {resendingVerification ? 'Sending…' : 'Resend code'}
                  </button>
                </div>
              </form>
            </div>
          )}
          {children}
          <WhatsAppWidget />
        </main>
      </div>
    </div>
  );
}
