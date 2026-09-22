'use client';

import ThemedLogo from '../../components/ThemedLogo';
import ThemeToggle from '../../components/ThemeToggle';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getPlatformPaymentConfig } from '../../lib/firestore';
import toast from 'react-hot-toast';
import PageLoader from '../../components/PageLoader';

const NAV = [
  { href: '/influencer',             label: 'Dashboard' },
  { href: '/influencer/commissions', label: 'Commissions' },
  { href: '/influencer/profile',     label: 'Profile' },
  { href: '/influencer/support',     label: 'Support' },
  { href: '/influencer/settings',    label: 'Settings' },
];

export default function InfluencerLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, signOut } = useAuth();
  const pathname = usePathname();
  const router   = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [supportWhatsapp, setSupportWhatsapp] = useState('');

  useEffect(() => {
    getPlatformPaymentConfig().then((c) => setSupportWhatsapp(c?.supportWhatsapp ?? ''));
  }, []);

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

  const currentLabel = NAV.find((n) => n.href === pathname)?.label ?? 'Partner Portal';

  const initials = (profile.displayName ?? profile.email ?? '??').slice(0, 2).toUpperCase();

  return (
    <div className="influencer-shell staff-ui flex h-screen bg-soft overflow-hidden">

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="modal-scrim fixed inset-0 z-40 bg-deep/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:relative inset-y-0 left-0 z-50 lg:z-auto
          w-72 flex flex-col flex-shrink-0 border-r border-hairline bg-page
          transition-transform duration-[220ms] ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="flex min-h-[72px] flex-shrink-0 items-center justify-between border-b border-hairline px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-ui bg-soft">
              <span className="text-[0.75rem] font-medium text-ink">{initials}</span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium leading-tight tracking-tight text-ink">
                {profile.displayName}
              </p>
              <p className="field-label mt-0.5">
                Partner Portal
              </p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="flex-shrink-0 p-1 text-muted transition-colors hover:text-ink lg:hidden"
            aria-label="Close menu"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-5">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center rounded-ui px-4 py-2.5 text-[0.8125rem] font-medium transition-colors ${
                  active ? 'bg-ink text-page' : 'text-muted hover:bg-soft hover:text-ink'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex-shrink-0 border-t border-hairline px-4 py-5">
          <p className="mb-2 truncate px-4 text-[0.75rem] text-muted">{profile.email}</p>
          <button
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full rounded-ui px-4 py-2.5 text-left text-[0.8125rem] font-medium text-muted transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            {signingOut ? 'Signing Out…' : 'Sign Out'}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="h-16 bg-page border-b border-hairline flex items-center justify-between px-4 sm:px-8 flex-shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-8 h-8 flex flex-col items-center justify-center gap-[5px]"
              aria-label="Open menu"
            >
              <span className="block w-5 h-[1.5px] bg-ink" />
              <span className="block w-5 h-[1.5px] bg-ink" />
              <span className="block w-5 h-[1.5px] bg-ink" />
            </button>
            <h1 className="field-label">
              {currentLabel}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="lg:hidden"><ThemedLogo kind="icon" className="h-7 w-7 object-contain" /></Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 lg:px-10 py-6 sm:py-8">
          {children}
        </main>
      </div>

      {/* WhatsApp support float — only rendered when the admin has set a number */}
      {supportWhatsapp && (
        <a
          href={`https://wa.me/${supportWhatsapp}?text=${encodeURIComponent(`Hi, I need support with my Kuxtoma influencer account. My name is ${profile.displayName ?? profile.email}.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="group fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-lg transition-colors hover:bg-[#1ebe5d]"
          aria-label="Chat with support on WhatsApp"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="white">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
          </svg>
          <span className="pointer-events-none absolute right-16 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-[0.75rem] font-medium text-page opacity-0 transition-opacity group-hover:opacity-100">
            Chat with support
          </span>
        </a>
      )}
    </div>
  );
}
