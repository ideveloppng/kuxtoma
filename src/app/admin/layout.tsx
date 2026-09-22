'use client';

import PasswordInput from '../../components/PasswordInput';
import ThemedLogo from '../../components/ThemedLogo';
import ThemeToggle from '../../components/ThemeToggle';
import AuthShell from '../../components/AuthShell';
import { Input } from '../../components/Input';
import Button from '../../components/Button';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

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
    <AuthShell
      headline="Run the platform from one place."
      sub="Review vendor applications, monitor transactions, and keep Kuxtoma running smoothly."
      bannerHeadline="Admin sign in"
    >
      <div className="staff-ui">
        <p className="field-label mb-3">Admin Portal</p>
        <h1 className="mb-8 text-[clamp(1.9rem,4vw,2.6rem)] font-medium leading-none tracking-[-0.03em] text-ink">Sign in to continue</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Input label="Email address" type="email" required placeholder="admin@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <PasswordInput label="Password" required placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" size="lg" loading={loading} className="w-full">Sign In</Button>
        </form>

        <div className="mt-8">
          <Link href="/" className="link-draw text-[0.8125rem] text-muted">← Back to homepage</Link>
        </div>
      </div>
    </AuthShell>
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
    <div className="admin-shell flex min-h-screen items-center justify-center bg-soft px-4">
      <div className="w-full max-w-sm text-center">
        <p className="field-label mb-3">Admin Portal</p>
        <h1 className="mb-2 text-2xl font-medium tracking-tight text-ink">Access Denied</h1>
        <p className="mb-6 text-sm leading-relaxed text-muted">
          <strong>{email}</strong> does not have admin privileges.
        </p>
        <Button onClick={handleSignOut} loading={signingOut}>Sign Out &amp; Try Again</Button>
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
    <div className="admin-shell staff-ui flex h-screen bg-soft overflow-hidden">

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="modal-scrim fixed inset-0 z-40 bg-deep/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — fixed drawer on mobile, in-flow on desktop */}
      <aside
        className={`
          fixed lg:relative inset-y-0 left-0 z-50 lg:z-auto
          w-72 flex flex-col flex-shrink-0 border-r border-hairline bg-page
          transition-transform duration-[220ms] ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="flex min-h-[72px] flex-shrink-0 items-center justify-between border-b border-hairline px-6 py-4">
          <div className="flex items-center gap-3">
            <div>
              <ThemedLogo kind="logo" className="mb-0.5 h-6 w-auto object-contain" />
              <span className="field-label">Admin Portal</span>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="p-1 text-muted transition-colors hover:text-ink lg:hidden"
            aria-label="Close menu"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="field-label px-4 pb-1 pt-4">{group.label}</p>
              {group.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`mx-2 flex items-center rounded-ui px-4 py-2.5 text-[0.8125rem] font-medium transition-colors ${
                      active ? 'bg-ink text-page' : 'text-muted hover:bg-soft hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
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
            <ThemedLogo kind="icon" wrapperClassName="inline-flex lg:hidden" className="h-7 w-7 object-contain" />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-8 lg:px-10 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
