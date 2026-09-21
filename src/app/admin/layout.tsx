'use client';

import ThemeToggle from '../../components/ThemeToggle';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Poppins } from 'next/font/google';

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] });
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import PageLoader from '../../components/PageLoader';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { href: '/admin',            label: 'Dashboard' },
      { href: '/admin/analytics',  label: 'Analytics' },
      { href: '/admin/vendors',    label: 'Vendors' },
    ],
  },
  {
    label: 'Billing',
    items: [
      { href: '/admin/pricing',        label: 'Pricing' },
      { href: '/admin/subscriptions',  label: 'Subscriptions' },
      { href: '/admin/plan-promos',    label: 'Plan Promos' },
    ],
  },
  {
    label: 'Marketing',
    items: [
      { href: '/admin/broadcasts',          label: 'Broadcasts' },
      { href: '/admin/push-notifications',  label: 'Push Notifications' },
      { href: '/admin/referrals',           label: 'Referrals' },
      { href: '/admin/influencers',         label: 'Influencers' },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '/admin/domains',  label: 'Domains' },
      { href: '/admin/messages', label: 'Messages' },
      { href: '/admin/help',     label: 'Help Articles' },
      { href: '/admin/settings', label: 'Settings' },
    ],
  },
];

const NAV_FLAT = NAV_GROUPS.flatMap((g) => g.items);

// ─── Admin login ──────────────────────────────────────────────────────────────

function AdminLogin() {
  const { signIn } = useAuth();
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]   = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await signIn(email, password);
    } catch {
      toast.error('Invalid email or password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-soft flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <Link href="/"><Image src="/logo.png" alt="Kuxtoma" width={100} height={28} className="h-6 w-auto object-contain" /></Link>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted mt-6 mb-2">Admin Portal</p>
          <h1 className="text-2xl font-bold tracking-tighter text-ink">Sign in to continue</h1>
        </div>

        <form onSubmit={handleSubmit} className="border border-hairline bg-page">
          <div className="px-6 py-5 space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Email Address</label>
              <input type="email" required placeholder="admin@example.com" value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Password</label>
              <div className="relative">
                <input type={showPw ? 'text' : 'password'} required placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-hairline px-4 py-3 pr-11 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink" />
                <button type="button" tabIndex={-1} onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink transition-colors p-1">
                  {showPw ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>
          <div className="px-6 py-5 border-t border-hairline">
            <button type="submit" disabled={loading}
              className="w-full bg-accent text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors disabled:opacity-40 flex items-center justify-center gap-2">
              {loading && <span className="w-3 h-3 border-2 border-page border-t-transparent animate-spin" />}
              Sign In
            </button>
          </div>
        </form>

        <div className="mt-4 text-center">
          <Link href="/" className="text-[10px] font-bold uppercase tracking-widest text-muted hover:text-muted transition-colors">← Back to Homepage</Link>
        </div>
      </div>
    </div>
  );
}

// ─── Access denied ────────────────────────────────────────────────────────────

function AccessDenied({ email }: { email: string }) {
  const { signOut } = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    await signOut();
    router.push('/admin');
  }
  return (
    <div className="min-h-screen bg-soft flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-3">Admin Portal</p>
        <h1 className="text-2xl font-bold tracking-tighter text-ink mb-2">Access Denied</h1>
        <p className="text-sm text-muted mb-6 leading-relaxed">
          <strong>{email}</strong> does not have admin privileges.
        </p>
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          className="bg-accent text-white px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {signingOut ? 'Signing Out…' : 'Sign Out & Try Again'}
        </button>
      </div>
    </div>
  );
}

// ─── Dashboard shell ──────────────────────────────────────────────────────────

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, signOut } = useAuth();
  const pathname = usePathname();
  const router   = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Close sidebar on route change
  useEffect(() => { setSidebarOpen(false); }, [pathname]);

  if (loading) {
    return (
      <div className="min-h-screen bg-soft flex items-center justify-center">
        <PageLoader />
      </div>
    );
  }

  if (!user)                        return <AdminLogin />;
  if (profile?.role !== 'admin')    return <AccessDenied email={user.email ?? ''} />;

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    await signOut();
    toast.success('Signed out');
    router.push('/admin');
  }

  const currentLabel = NAV_FLAT.find((n) => n.href === pathname)?.label ?? 'Admin';

  return (
    <div className={`${poppins.className} flex h-screen bg-soft overflow-hidden`}>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-deep/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — fixed drawer on mobile, in-flow on desktop */}
      <aside
        className={`
          fixed lg:relative inset-y-0 left-0 z-50 lg:z-auto
          w-72 bg-deep flex flex-col flex-shrink-0
          transition-transform duration-[220ms] ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="min-h-[72px] flex items-center justify-between px-6 border-b border-white/10 flex-shrink-0 py-4">
          <div className="flex items-center gap-3">
            <div>
              <Image src="/logo-white.png" alt="Kuxtoma" width={100} height={28} className="h-6 w-auto object-contain mb-0.5" />
              <span className="text-[9px] font-bold uppercase tracking-widest text-white/40">Admin Portal</span>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-white/40 hover:text-white transition-colors p-1"
            aria-label="Close menu"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <nav className="flex-1 py-3 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-4 pt-4 pb-1 text-[9px] font-bold tracking-widest text-white/25 uppercase">{group.label}</p>
              {group.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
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
            <h1 className="text-[10px] font-bold uppercase tracking-widest text-muted">
              {currentLabel}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Image src="/icon.png" alt="Kuxtoma" width={28} height={28} className="lg:hidden h-7 w-7 object-contain" />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 lg:px-10 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
