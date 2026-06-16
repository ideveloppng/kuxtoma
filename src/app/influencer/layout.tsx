'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const NAV = [
  { href: '/influencer',             label: 'Dashboard' },
  { href: '/influencer/commissions', label: 'Commissions' },
  { href: '/influencer/settings',    label: 'Settings' },
];

export default function InfluencerLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, signOut } = useAuth();
  const pathname = usePathname();
  const router   = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isRegisterPage = pathname === '/influencer/register';

  useEffect(() => { setSidebarOpen(false); }, [pathname]);

  useEffect(() => {
    if (loading || isRegisterPage) return;

    if (!user) {
      router.replace('/influencer/register');
      return;
    }

    if (profile === null) {
      toast.error('Influencer profile not found. Please sign up again.');
      signOut();
      router.replace('/influencer/register');
      return;
    }

    if (profile.role !== 'influencer') {
      toast.error('This account is not an influencer account.');
      signOut();
      router.replace('/influencer/register');
    }
  }, [user, profile, loading, router, isRegisterPage, signOut]);

  if (isRegisterPage) return <>{children}</>;

  if (loading || !user || profile?.role !== 'influencer') {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <span className="w-5 h-5 border-2 border-[#0A0A0A] border-t-transparent animate-spin" />
      </div>
    );
  }

  async function handleSignOut() {
    await signOut();
    toast.success('Signed out');
    router.push('/');
  }

  const currentLabel = NAV.find((n) => n.href === pathname)?.label ?? 'Partner Portal';

  const initials = (profile.displayName ?? profile.email ?? '??').slice(0, 2).toUpperCase();

  return (
    <div className="flex h-screen bg-[#F5F5F5] overflow-hidden">

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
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
            <div className="w-10 h-10 flex-shrink-0 bg-white/10 flex items-center justify-center">
              <span className="text-[11px] font-bold text-white">{initials}</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate leading-tight">
                {profile.displayName}
              </p>
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mt-0.5">
                Partner Portal
              </p>
            </div>
          </div>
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

        <nav className="flex-1 px-4 py-5 space-y-1 overflow-y-auto">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center px-4 py-3 text-[11px] font-bold uppercase tracking-widest transition-colors ${
                  active ? 'bg-white text-black' : 'text-white/50 hover:text-white hover:bg-white/10'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="px-4 py-5 border-t border-white/10 flex-shrink-0">
          <p className="px-4 text-[10px] text-white/40 mb-2 truncate">{profile.email}</p>
          <button
            onClick={handleSignOut}
            className="w-full text-left px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-white/50 hover:text-white hover:bg-white/10 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="h-16 bg-white border-b border-[#E5E5E5] flex items-center justify-between px-4 sm:px-8 flex-shrink-0">
          <div className="flex items-center gap-3">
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
          <Link href="/" className="lg:hidden text-[10px] font-bold tracking-tighter text-[#0A0A0A]">KUXTOMA</Link>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 lg:px-10 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
