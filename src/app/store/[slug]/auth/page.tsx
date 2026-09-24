'use client';

import PasswordInput from '../../../../components/PasswordInput';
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

  const [verifyStep,    setVerifyStep]    = useState(false);
  const [verifyUid,     setVerifyUid]     = useState('');
  const [verifyEmail,   setVerifyEmail]   = useState('');
  const [verifyCode,    setVerifyCode]    = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);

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
      router.push(`/${slug}`);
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
      try {
        await fetch('/api/send-verification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid, email: regEmail, displayName: regName.trim(), role: 'customer' }),
        });
      } catch {
        toast.error('Could not send verification email. Use Resend code below.');
      }
      setVerifyUid(uid);
      setVerifyEmail(regEmail);
      setVerifyStep(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (verifyCode.length !== 6) { toast.error('Enter the 6-digit code from your email.'); return; }
    setVerifyLoading(true);
    try {
      const res = await fetch('/api/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: verifyUid, code: verifyCode }),
      });
      if (!res.ok) {
        const { error } = await res.json();
        toast.error(error === 'expired_code' ? 'Code expired. Click "Resend code" to get a new one.' : 'Incorrect code. Please try again.');
        return;
      }
      toast.success('Email verified!');
      router.push(`/${slug}`);
    } catch {
      toast.error('Verification failed. Please try again.');
    } finally {
      setVerifyLoading(false);
    }
  }

  async function handleResendCode() {
    if (!verifyUid || !verifyEmail) return;
    try {
      await fetch('/api/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: verifyUid, email: verifyEmail, displayName: regName.trim(), role: 'customer' }),
      });
      setVerifyCode('');
      toast.success('New code sent. Check your inbox.');
    } catch {
      toast.error('Could not resend. Please try again.');
    }
  }

  if (verifyStep) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="mb-6">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">{store?.name}</p>
          <h1 className="text-2xl font-medium tracking-tight text-[#0A0A0A]">Verify your email</h1>
        </div>
        <div className="border border-[#E5E5E5] bg-white rounded-lg">
          <form onSubmit={handleVerify}>
            <div className="px-6 py-8 space-y-5">
              <p className="text-sm text-[#737373] leading-relaxed">
                We sent a 6-digit code to <strong className="text-[#0A0A0A]">{verifyEmail}</strong>. Enter it below. The code expires in 10 minutes.
              </p>
              <div className="flex flex-col gap-1.5">
                <label className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Verification Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full border border-[#E5E5E5] px-4 py-4 text-3xl font-medium text-center tracking-[0.5em] bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors rounded-lg"
                  autoFocus
                />
              </div>
            </div>
            <div className="px-6 py-5 border-t border-[#E5E5E5] space-y-3">
              <Button type="submit" loading={verifyLoading} disabled={verifyCode.length !== 6} className="w-full justify-center">
                Verify & Continue
              </Button>
              <button
                type="button"
                onClick={handleResendCode}
                className="w-full text-center text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors"
              >
                Resend code
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="mb-6">
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">
          {store?.name}
        </p>
        <h1 className="text-2xl font-medium tracking-tight text-[#0A0A0A]">
          {tab === 'login' ? 'Sign in to your account' : 'Create an account'}
        </h1>
      </div>

      <div role="tablist" aria-label="Sign in or register" className="mb-6 inline-flex w-fit gap-1 rounded-full bg-[#F5F5F5] p-1">
        {(['login', 'register'] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-full px-6 py-2 text-[0.75rem] font-medium transition-colors ${
              tab === t ? 'bg-[#0A0A0A] text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            {t === 'login' ? 'Sign In' : 'Register'}
          </button>
        ))}
      </div>

      {tab === 'login' ? (
        <div className="border border-[#E5E5E5] bg-white rounded-lg">
          <form onSubmit={handleLogin}>
            <div className="px-6 py-5 space-y-4">
              <Input label="Email" type="email" required placeholder="you@example.com" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} />
              <div className="space-y-1.5">
                <PasswordInput label="Password" required placeholder="Your password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} />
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
                  <p className="text-sm font-medium text-[#0A0A0A]">Check your inbox</p>
                  <p className="text-[0.75rem] text-[#737373]">
                    A password reset link has been sent to <strong>{resetEmail}</strong>. Check your spam folder if you don&apos;t see it.
                  </p>
                  <button
                    onClick={() => { setShowForgot(false); setResetSent(false); }}
                    className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors"
                  >
                    Back to sign in
                  </button>
                </div>
              ) : (
                <form onSubmit={handlePasswordReset} className="space-y-3">
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Reset Password</p>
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
        <form onSubmit={handleRegister} className="border border-[#E5E5E5] bg-white rounded-lg">
          <div className="px-6 py-5 space-y-4">
            <Input label="Full Name" required placeholder="Jane Doe" value={regName} onChange={(e) => setRegName(e.target.value)} />
            <Input label="Email" type="email" required placeholder="you@example.com" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} />
            <PasswordInput label="Password" required placeholder="Min. 8 characters" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} />
          </div>
          <div className="px-6 py-5 border-t border-[#E5E5E5]">
            <Button type="submit" loading={loading} className="w-full justify-center">Create Account</Button>
          </div>
        </form>
      )}

      <div className="mt-6 text-center">
        <Link
          href={`/${slug}`}
          className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A] transition-colors"
        >
          Back to store
        </Link>
      </div>
    </div>
  );
}
