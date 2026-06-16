'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../../context/AuthContext';
import { upsertStoreCustomer } from '../../../../lib/firestore';
import { auth } from '../../../../../config/firebase';
import { Input } from '../../../../components/Input';
import Button from '../../../../components/Button';
import { useStore } from '../layout';
import toast from 'react-hot-toast';
import Link from 'next/link';

type Tab = 'login' | 'register';

export default function StoreAuthPage() {
  const params = useParams();
  const slug = params.slug as string;
  const { store } = useStore();
  const { signIn, signUp, sendPasswordReset } = useAuth();
  const router = useRouter();

  const [tab, setTab] = useState<Tab>('login');
  const [loading, setLoading] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regName, setRegName] = useState('');

  const [showForgot, setShowForgot]   = useState(false);
  const [resetEmail, setResetEmail]   = useState('');
  const [resetSent,  setResetSent]    = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  async function handlePasswordReset(e: React.FormEvent) {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetLoading(true);
    try {
      await sendPasswordReset(resetEmail.trim());
      setResetSent(true);
    } catch {
      toast.error('Could not send reset email. Check the address and try again.');
    } finally {
      setResetLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await signIn(loginEmail, loginPassword);
      if (auth.currentUser && store) {
        await upsertStoreCustomer(store.id, auth.currentUser.uid, {
          uid: auth.currentUser.uid,
          displayName: auth.currentUser.displayName ?? loginEmail.split('@')[0],
          email: auth.currentUser.email ?? loginEmail,
        });
      }
      toast.success('Welcome back!');
      router.push(`/store/${slug}`);
    } catch {
      toast.error('Invalid email or password');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!regName.trim()) { toast.error('Please enter your name'); return; }
    setLoading(true);
    try {
      const uid = await signUp(regEmail, regPassword, regName.trim(), 'customer', store?.id);
      if (store) {
        await upsertStoreCustomer(store.id, uid, {
          uid,
          displayName: regName.trim(),
          email: regEmail,
        });
      }
      fetch('/api/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, email: regEmail, displayName: regName.trim() }),
      }).catch(() => {});
      toast.success('Account created! Check your email to verify your address.');
      router.push(`/store/${slug}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="mb-6">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">
          {store?.name}
        </p>
        <h1 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
          {tab === 'login' ? 'Sign in to your account' : 'Create an account'}
        </h1>
      </div>

      <div className="flex border border-[#E5E5E5] bg-white mb-6 w-fit">
        {(['login', 'register'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-6 py-2.5 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 transition-colors ${
              tab === t ? 'bg-black text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {t === 'login' ? 'Sign In' : 'Register'}
          </button>
        ))}
      </div>

      {tab === 'login' ? (
        <div className="border border-[#E5E5E5] bg-white">
          <form onSubmit={handleLogin}>
            <div className="px-6 py-5 space-y-4">
              <Input label="Email" type="email" required placeholder="you@example.com" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} />
              <div className="space-y-1.5">
                <Input label="Password" type="password" required placeholder="Your password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} />
                <button
                  type="button"
                  onClick={() => { setShowForgot((v) => !v); setResetSent(false); setResetEmail(loginEmail); }}
                  className="text-sm text-[#737373] hover:text-[#0A0A0A] underline underline-offset-2 transition-colors"
                >
                  Forgot password?
                </button>
              </div>
            </div>
            <div className="px-6 py-5 border-t border-[#E5E5E5]">
              <Button type="submit" loading={loading} className="w-full justify-center">Sign In</Button>
            </div>
          </form>

          {showForgot && (
            <div className="border-t border-[#E5E5E5] px-6 py-5 bg-[#F9F9F9]">
              {resetSent ? (
                <div className="space-y-2">
                  <p className="text-sm font-bold text-[#0A0A0A]">Check your inbox</p>
                  <p className="text-[11px] text-[#737373]">
                    A password reset link has been sent to <strong>{resetEmail}</strong>. Check your spam folder if you don&apos;t see it.
                  </p>
                  <button
                    onClick={() => { setShowForgot(false); setResetSent(false); }}
                    className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                  >
                    ← Back to sign in
                  </button>
                </div>
              ) : (
                <form onSubmit={handlePasswordReset} className="space-y-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Reset Password</p>
                  <Input
                    type="email" required
                    placeholder="Enter your email address"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                  />
                  <Button type="submit" loading={resetLoading} size="sm" className="w-full justify-center">
                    Send Reset Link
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleRegister} className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-5 space-y-4">
            <Input label="Full Name" required placeholder="Jane Doe" value={regName} onChange={(e) => setRegName(e.target.value)} />
            <Input label="Email" type="email" required placeholder="you@example.com" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} />
            <Input label="Password" type="password" required placeholder="Min. 8 characters" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} />
          </div>
          <div className="px-6 py-5 border-t border-[#E5E5E5]">
            <Button type="submit" loading={loading} className="w-full justify-center">Create Account</Button>
          </div>
        </form>
      )}

      <div className="mt-6 text-center">
        <Link
          href={`/store/${slug}`}
          className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
        >
          ← Back to Store
        </Link>
      </div>
    </div>
  );
}
