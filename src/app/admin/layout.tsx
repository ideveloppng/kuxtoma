'use client';

import PasswordInput from '../../components/PasswordInput';
import DashShell, { type NavGroup } from '../../components/dash/DashShell';
import JoinShell from '../../components/home/JoinShell';
import ResetPassword, { signInError } from '../../components/home/ResetPassword';
import {
  IconBarChart, IconBell, IconCreditCard, IconGlobe, IconHelpCircle, IconHome, IconMail, IconMegaphone, IconSettings,
  IconShare, IconStar, IconStorefront, IconTag, IconUsers,
} from '../../components/vendor/icons';
import { Input } from '../../components/Input';
import Button from '../../components/Button';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import PageLoader from '../../components/PageLoader';

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { href: '/admin', label: 'Dashboard', icon: <IconHome /> },
      { href: '/admin/analytics', label: 'Analytics', icon: <IconBarChart /> },
      { href: '/admin/vendors', label: 'Vendors', icon: <IconStorefront /> },
    ],
  },
  {
    label: 'Billing',
    items: [
      { href: '/admin/pricing', label: 'Pricing', icon: <IconTag /> },
      { href: '/admin/subscriptions', label: 'Subscriptions', icon: <IconCreditCard /> },
      { href: '/admin/plan-promos', label: 'Plan Promos', icon: <IconStar /> },
    ],
  },
  {
    label: 'Marketing',
    items: [
      { href: '/admin/broadcasts', label: 'Broadcasts', icon: <IconMegaphone /> },
      { href: '/admin/push-notifications', label: 'Push Notifications', icon: <IconBell /> },
      { href: '/admin/referrals', label: 'Referrals', icon: <IconShare /> },
      { href: '/admin/influencers', label: 'Influencers', icon: <IconUsers /> },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '/admin/domains', label: 'Domains', icon: <IconGlobe /> },
      { href: '/admin/messages', label: 'Messages', icon: <IconMail /> },
      { href: '/admin/help', label: 'Help Articles', icon: <IconHelpCircle /> },
      { href: '/admin/settings', label: 'Settings', icon: <IconSettings /> },
    ],
  },
];

// ─── Admin login ──────────────────────────────────────────────────────────────

function AdminLogin() {
  const { signIn } = useAuth();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [forgot, setForgot]     = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signIn(email, password);
    } catch (err) {
      setError(signInError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <JoinShell
      side="admin"
      headline="Every shop, one place."
      sub="Approve vendors, follow payments and answer messages."
    >
      {forgot ? <ResetPassword email={email} onBack={() => setForgot(false)} /> : (
        <>
          <div>
            <h1 className="k-h2">Admin sign in</h1>
            <p className="k-lede mt-4">For the Kuxtoma team only.</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-6">
            <Input label="Email address" type="email" autoComplete="username" required placeholder="you@kuxtoma.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <PasswordInput label="Password" autoComplete="current-password" required placeholder="Your password" error={error} value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} />
            <Button type="submit" size="lg" loading={loading} className="w-full">Sign in</Button>
          </form>
          <div className="k-join-row">
            <button type="button" onClick={() => { setForgot(true); setError(''); }} className="link-draw text-[0.8125rem] text-ink">Forgot password?</button>
            <Link href="/vendor/register?signin=1" className="link-draw text-[0.8125rem] text-muted">Vendor sign in</Link>
          </div>
        </>
      )}
    </JoinShell>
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
    <JoinShell side="admin" headline="Every shop, one place." sub="Approve vendors, follow payments and answer messages.">
      <div>
        <h1 className="k-h2">No admin access</h1>
        <p className="k-lede mt-4">
          You are signed in as <strong className="break-words font-medium text-ink">{email}</strong>, which is not an admin account.
        </p>
      </div>
      <Button size="lg" onClick={handleSignOut} loading={signingOut}>Use another account</Button>
    </JoinShell>
  );
}

// ─── Dashboard shell ──────────────────────────────────────────────────────────

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, signOut } = useAuth();
  const router   = useRouter();
  const [signingOut, setSigningOut] = useState(false);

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

  return (
    <DashShell
      area="admin-shell"
      home="/admin"
      name="Kuxtoma"
      portal="Admin"
      logo
      groups={NAV_GROUPS}
      email={profile.email}
      onSignOut={handleSignOut}
      signingOut={signingOut}
    >
      {children}
    </DashShell>
  );
}
