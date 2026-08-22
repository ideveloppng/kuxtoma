'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import { setUser } from '../../../lib/firestore';
import type { UserProfile } from '../../../lib/types';
import type { AuthCredential } from 'firebase/auth';
import { Input } from '../../../components/Input';
import Button from '../../../components/Button';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { z } from 'zod';
import Image from 'next/image';

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/>
      <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/>
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0124 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/>
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 01-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/>
    </svg>
  );
}

const registerSchema = z.object({
  email:       z.string().email('Invalid email address'),
  password:    z.string().min(8, 'Password must be at least 8 characters'),
  displayName: z.string().min(2, 'Full name required'),
  phone:       z.string().min(7, 'Phone number is required'),
});

type Tab = 'register' | 'login';

const FEATURES = [
  { label: 'Instant setup',     desc: 'Create your account and go live in minutes.' },
  { label: 'Zero commission',   desc: 'Keep every naira you earn. No platform cut.' },
  { label: 'Payments built-in', desc: 'Bank transfer and online payments from day one.' },
];

function EyeOn() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}

function EyeOff() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

function PasswordInput({
  label, placeholder, value, onChange, error,
}: {
  label: string; placeholder: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; error?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          className={`w-full border px-4 py-3 pr-11 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors ${
            error ? 'border-red-400' : 'border-[#E5E5E5]'
          }`}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          tabIndex={-1}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#0A0A0A] transition-colors p-1"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff /> : <EyeOn />}
        </button>
      </div>
      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

function VendorRegisterPageInner() {
  const {
    user, profile, loading: authLoading, createAuthUser, deleteCurrentUser, signIn, sendPasswordReset, refreshProfile,
    signInWithGoogle, linkGoogleWithPassword,
  } = useAuth();
  const router = useRouter();

  const [tab, setTab]         = useState<Tab>('register');
  const [loading, setLoading] = useState(false);
  const [verifyStep,    setVerifyStep]    = useState(false);
  const [verifyUid,     setVerifyUid]     = useState('');
  const [verifyEmail,   setVerifyEmail]   = useState('');
  const [verifyCode,    setVerifyCode]    = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [isRecovery,    setIsRecovery]    = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPw, setLoginPw]       = useState('');
  const [showForgot,   setShowForgot]   = useState(false);
  const [resetEmail,   setResetEmail]   = useState('');
  const [resetSent,    setResetSent]    = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const [googleLoading, setGoogleLoading] = useState(false);
  const [linkPrompt, setLinkPrompt] = useState<{ email: string; pendingCredential: AuthCredential } | null>(null);
  const [linkPassword, setLinkPassword] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);

  const [form, setFormState] = useState({ email: '', password: '', displayName: '', phone: '' });

  // Recovery: user is signed in (from a previous partial registration) but has
  // no Firestore profile. Send them a new verification code automatically.
  useEffect(() => {
    if (!authLoading && user && profile === null && !verifyStep) {
      setIsRecovery(true);
      setVerifyUid(user.uid);
      setVerifyEmail(user.email ?? '');
      setVerifyStep(true);
      fetch('/api/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName ?? 'Vendor',
          role: 'vendor',
        }),
      });
    }
  }, [authLoading, user, profile, verifyStep]);

  function set(field: string, value: string) {
    setFormState((p) => ({ ...p, [field]: value }));
    setErrors((p) => ({ ...p, [field]: '' }));
  }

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

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrors({});

    const result = registerSchema.safeParse(form);
    if (!result.success) {
      const fe: Record<string, string> = {};
      result.error.issues.forEach((i) => { if (i.path[0]) fe[i.path[0] as string] = i.message; });
      setErrors(fe);
      setLoading(false);
      return;
    }

    if (!agreedToTerms) {
      toast.error('You must agree to the Vendor Terms of Service before registering.');
      setLoading(false);
      return;
    }

    try {
      // Only create the Auth user here — Firestore profile is written AFTER
      // email verification so wrong-email signups leave no orphan records.
      const uid = await createAuthUser(form.email, form.password, form.displayName);

      // Fire-and-forget — don't block showing the verify step on email delivery
      fetch('/api/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, email: form.email, displayName: form.displayName, role: 'vendor' }),
      }).catch(() => toast.error('Could not send verification email — use Resend code below.'));

      setVerifyUid(uid);
      setVerifyEmail(form.email);
      setVerifyStep(true);
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code === 'auth/email-already-in-use') {
        toast.error('An account with this email already exists. Use Sign In instead.');
        setTab('login');
        setLoginEmail(form.email);
      } else {
        toast.error(err instanceof Error ? err.message : 'Registration failed');
        console.error('[register]', err);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await signIn(loginEmail, loginPw);
      router.push('/vendor');
    } catch {
      toast.error('Invalid email or password');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle('vendor');
      if (result.status === 'link-required') {
        setLinkPrompt({ email: result.email, pendingCredential: result.pendingCredential });
      } else {
        router.push('/vendor');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        toast.error('Google sign-in failed. Please try again.');
        console.error('[register] google sign-in', err);
      }
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleLinkSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!linkPrompt) return;
    setLinkLoading(true);
    try {
      await linkGoogleWithPassword(linkPrompt.email, linkPassword, linkPrompt.pendingCredential);
      toast.success('Google sign-in linked to your account.');
      setLinkPrompt(null);
      setLinkPassword('');
      router.push('/vendor');
    } catch {
      toast.error('Incorrect password. Please try again.');
    } finally {
      setLinkLoading(false);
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
      // Email confirmed — now write the Firestore vendor profile for the first time.
      // In recovery mode, fall back to the Firebase Auth display name since the
      // registration form was never filled in.
      const displayName = form.displayName || user?.displayName || 'Vendor';
      await setUser(verifyUid, {
        uid: verifyUid,
        email: verifyEmail,
        displayName,
        role: 'vendor',
        ...(form.phone ? { phone: form.phone } : {}),
        emailVerified: true,
      } as UserProfile);
      toast.success('Email verified!');
      await refreshProfile();
      router.push('/vendor');
    } catch {
      toast.error('Verification failed. Please try again.');
    } finally {
      setVerifyLoading(false);
    }
  }

  async function handleGoBack() {
    try {
      await deleteCurrentUser();
    } catch {
      // Deletion may fail if the session expired — safe to ignore and proceed.
    }
    setVerifyStep(false);
    setVerifyUid('');
    setVerifyEmail('');
    setVerifyCode('');
    // Keep form values so the user only needs to fix their email.
  }

  async function handleResendCode() {
    if (!verifyUid || !verifyEmail || resendLoading) return;
    setResendLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch('/api/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: verifyUid, email: verifyEmail, displayName: form.displayName, role: 'vendor' }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error('send_failed');
      setVerifyCode('');
      toast.success('New code sent. Check your inbox.');
    } catch (e: unknown) {
      clearTimeout(timer);
      if ((e as { name?: string }).name === 'AbortError') {
        toast.error('Request timed out — check spam or try again.');
      } else {
        toast.error('Could not resend. Please try again.');
      }
    } finally {
      setResendLoading(false);
    }
  }

  if (verifyStep) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center px-5">
        <div className="w-full max-w-md">
          <div className="border border-[#E5E5E5] bg-white">
            <div className="px-6 py-4 border-b border-[#E5E5E5]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Verify your email</p>
            </div>
            <form onSubmit={handleVerify}>
              <div className="px-6 py-8 space-y-5">
                <div className="w-12 h-12 bg-accent flex items-center justify-center">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tighter text-[#0A0A0A] mb-1">
                    {isRecovery ? 'Complete your registration' : 'Check your inbox'}
                  </h2>
                  <p className="text-sm text-[#737373] leading-relaxed">
                    {isRecovery
                      ? <>Your account was created but never fully activated. We sent a new 6-digit code to <strong className="text-[#0A0A0A]">{verifyEmail}</strong>. Enter it to complete your registration.</>
                      : <>We sent a 6-digit code to <strong className="text-[#0A0A0A]">{verifyEmail}</strong>. Enter it below to verify your account. The code expires in 10 minutes.</>
                    }
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Verification Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full border border-[#E5E5E5] px-4 py-4 text-3xl font-bold text-center tracking-[0.5em] bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#CCCCCC] focus:outline-none focus:border-black transition-colors"
                    autoFocus
                  />
                </div>
              </div>
              <div className="px-6 py-5 border-t border-[#E5E5E5] space-y-3">
                <button
                  type="submit"
                  disabled={verifyLoading || verifyCode.length !== 6}
                  className="w-full bg-black text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {verifyLoading && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
                  Verify & Continue
                </button>
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={resendLoading}
                  className="w-full text-center text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors disabled:opacity-40"
                >
                  {resendLoading ? 'Sending…' : 'Resend code'}
                </button>
                {!isRecovery && (
                  <div className="border-t border-[#E5E5E5] pt-3">
                    <p className="text-[11px] text-[#737373] text-center">
                      Wrong email address?{' '}
                      <button
                        type="button"
                        onClick={handleGoBack}
                        className="font-bold text-[#0A0A0A] hover:underline"
                      >
                        Go back and correct it
                      </button>
                    </p>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">

      {/* ── Left panel ─────────────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[44%] xl:w-1/2 flex-shrink-0 sticky top-0 h-screen flex-col overflow-hidden">
        <Image
          src="/vendor-hero.jpg"
          alt=""
          fill
          className="object-cover grayscale object-top"
          priority
        />
        <div className="absolute inset-0 bg-black/65" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

        <div className="relative z-10 flex flex-col justify-between h-full px-10 xl:px-14 py-10">
          <Link href="/" className="w-fit">
            <Image src="/logo-white.png" alt="Kuxtoma" width={100} height={28} className="h-6 w-auto object-contain" />
          </Link>

          <div className="max-w-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40 mb-5">Vendor Portal</p>
            <h2 className="text-3xl xl:text-4xl font-bold tracking-tighter text-white leading-tight mb-5">
              The platform for<br />ambitious vendors.
            </h2>
            <p className="text-sm text-white/50 leading-relaxed">
              Join thousands of vendors already selling across Nigeria. Set up your store, accept payments, and manage orders — all from one dashboard.
            </p>
          </div>

          <div className="space-y-6">
            <div className="space-y-4">
              {FEATURES.map((f) => (
                <div key={f.label} className="flex items-start gap-3">
                  <div className="w-5 h-5 bg-white flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg width="10" height="10" viewBox="0 0 12 10" fill="none">
                      <path d="M1 5l3.5 3.5L11 1" stroke="#000" strokeWidth="1.8" strokeLinecap="square"/>
                    </svg>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-white">{f.label}</p>
                    <p className="text-[11px] text-white/40 mt-0.5">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-white/10 pt-5">
              <p className="text-sm text-white/60 italic leading-relaxed mb-3">
                &ldquo;I went from zero to accepting orders in the same afternoon I registered.&rdquo;
              </p>
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 bg-gradient-to-br from-orange-400 to-amber-300 flex items-center justify-center flex-shrink-0">
                  <span className="text-[9px] font-bold text-white">AO</span>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white">Adaeze O.</p>
                  <p className="text-[10px] text-white/40">Fashion Retailer, Lagos</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Right panel ─────────────────────────────────────────────── */}
      <div className="flex-1 min-h-screen bg-[#F5F5F5] flex flex-col">

        {/* Mobile header */}
        <header className="lg:hidden h-14 bg-white border-b border-[#E5E5E5] flex items-center justify-between px-5 flex-shrink-0">
          <Link href="/"><Image src="/logo.png" alt="Kuxtoma" width={100} height={28} className="h-6 w-auto object-contain" /></Link>
          <Link href="/" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">
            ← Home
          </Link>
        </header>

        <div className="flex-1 flex flex-col items-center justify-start px-5 sm:px-8 py-8 lg:py-12">
          <div className="w-full max-w-md">

            <Link href="/" className="hidden lg:inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors mb-8">
              ← Back to Homepage
            </Link>

            <div className="mb-7">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Vendor Portal</p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tighter text-[#0A0A0A]">
                {tab === 'register' ? 'Open your store' : 'Welcome back'}
              </h1>
            </div>

            {/* Tab switcher */}
            <div className="flex border border-[#E5E5E5] bg-white mb-6 w-fit">
              {(['register', 'login'] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 transition-colors ${
                    tab === t ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
                  }`}
                >
                  {t === 'register' ? 'Register' : 'Sign In'}
                </button>
              ))}
            </div>

            {/* Google sign-in */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="w-full flex items-center justify-center gap-2.5 border border-[#E5E5E5] bg-white py-3 text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] hover:border-black transition-colors disabled:opacity-50 mb-4"
            >
              {googleLoading
                ? <span className="w-3.5 h-3.5 border-2 border-[#0A0A0A] border-t-transparent rounded-full animate-spin" />
                : <GoogleIcon />}
              Continue with Google
            </button>
            <div className="flex items-center gap-3 mb-6">
              <div className="flex-1 h-px bg-[#E5E5E5]" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA]">or</span>
              <div className="flex-1 h-px bg-[#E5E5E5]" />
            </div>

            {/* ── Register form ── */}
            {tab === 'register' ? (
              <form onSubmit={handleRegister} className="border border-[#E5E5E5] bg-white">
                <div className="px-6 py-4 border-b border-[#E5E5E5]">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Account Details</p>
                </div>
                <div className="px-6 py-5 space-y-4">
                  <Input
                    label="Full Name" placeholder="Jane Doe"
                    value={form.displayName} onChange={(e) => set('displayName', e.target.value)}
                    error={errors.displayName}
                  />
                  <Input
                    label="Email Address" type="email" placeholder="you@example.com"
                    value={form.email} onChange={(e) => set('email', e.target.value)}
                    error={errors.email}
                  />
                  <PasswordInput
                    label="Password" placeholder="Min. 8 characters"
                    value={form.password} onChange={(e) => set('password', e.target.value)}
                    error={errors.password}
                  />
                  <Input
                    label="Phone Number" type="tel" placeholder="+234..."
                    value={form.phone} onChange={(e) => set('phone', e.target.value)}
                    error={errors.phone}
                  />
                </div>

                <div className="px-6 py-5 border-t border-[#E5E5E5] space-y-4">
                  <label className="flex items-start gap-3 cursor-pointer group">
                    <div className="relative flex-shrink-0 mt-0.5">
                      <input
                        type="checkbox"
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="sr-only"
                      />
                      <div className={`w-4 h-4 border flex items-center justify-center transition-colors ${
                        agreedToTerms ? 'bg-black border-black' : 'bg-[#F5F5F5] border-[#E5E5E5] group-hover:border-black'
                      }`}>
                        {agreedToTerms && (
                          <svg width="9" height="7" viewBox="0 0 12 10" fill="none">
                            <path d="M1 5l3.5 3.5L11 1" stroke="white" strokeWidth="1.8" strokeLinecap="square"/>
                          </svg>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] text-[#737373] leading-relaxed">
                      I am an independent seller and take full responsibility for my store and transactions. I have read and agree to the{' '}
                      <Link href="/legal/terms" target="_blank" className="text-[#0A0A0A] font-bold underline underline-offset-2 hover:text-accent transition-colors">
                        Vendor Terms of Service
                      </Link>.
                    </span>
                  </label>

                  <Button type="submit" loading={loading} disabled={!agreedToTerms} className="w-full justify-center">
                    Create Account
                  </Button>
                  <p className="text-[11px] text-[#737373] leading-relaxed">
                    After creating your account, you will set up your store details to go live.
                  </p>
                </div>
              </form>

            ) : (

              /* ── Login form ── */
              <div className="border border-[#E5E5E5] bg-white">
                <form onSubmit={handleLogin}>
                  <div className="px-6 py-4 border-b border-[#E5E5E5]">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Vendor Sign In</p>
                  </div>
                  <div className="px-6 py-5 space-y-4">
                    <Input
                      label="Email Address" type="email" placeholder="you@example.com"
                      value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)}
                    />
                    <div className="space-y-1.5">
                      <PasswordInput
                        label="Password" placeholder="Your password"
                        value={loginPw} onChange={(e) => setLoginPw(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => { setShowForgot((v) => !v); setResetSent(false); setResetEmail(loginEmail); }}
                        className="text-sm text-[#737373] hover:text-[#0A0A0A] underline underline-offset-2 transition-colors"
                      >
                        Forgot password?
                      </button>
                    </div>
                  </div>
                  <div className="px-6 py-5 border-t border-[#E5E5E5] space-y-4">
                    <Button type="submit" loading={loading} className="w-full justify-center">Sign In</Button>
                    <p className="text-[11px] text-[#737373]">
                      Don&apos;t have a store yet?{' '}
                      <button type="button" onClick={() => setTab('register')} className="font-bold text-[#0A0A0A] hover:underline">
                        Register here
                      </button>
                    </p>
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
            )}

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link href="/legal/terms"   className="text-[10px] text-[#AAAAAA] hover:text-[#737373] transition-colors">Terms</Link>
              <Link href="/legal/privacy" className="text-[10px] text-[#AAAAAA] hover:text-[#737373] transition-colors">Privacy</Link>
              <Link href="/contact"       className="text-[10px] text-[#AAAAAA] hover:text-[#737373] transition-colors">Help</Link>
            </div>
          </div>
        </div>
      </div>

      {/* Google account-linking prompt */}
      {linkPrompt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center px-5">
          <div className="w-full max-w-sm bg-white border border-[#E5E5E5]">
            <form onSubmit={handleLinkSubmit}>
              <div className="px-6 py-4 border-b border-[#E5E5E5]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Account Already Exists</p>
              </div>
              <div className="px-6 py-5 space-y-4">
                <p className="text-sm text-[#737373] leading-relaxed">
                  An account already exists for <strong className="text-[#0A0A0A]">{linkPrompt.email}</strong> with a password.
                  Enter your password to sign in and link your Google account for next time.
                </p>
                <PasswordInput
                  label="Password" placeholder="Your password"
                  value={linkPassword} onChange={(e) => setLinkPassword(e.target.value)}
                />
              </div>
              <div className="px-6 py-5 border-t border-[#E5E5E5] flex gap-3">
                <button
                  type="button"
                  onClick={() => { setLinkPrompt(null); setLinkPassword(''); }}
                  className="flex-1 border border-[#E5E5E5] py-3 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:border-black hover:text-[#0A0A0A] transition-colors"
                >
                  Cancel
                </button>
                <Button type="submit" loading={linkLoading} className="flex-1 justify-center">
                  Sign In & Link
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VendorRegisterPage() {
  return (
    <Suspense>
      <VendorRegisterPageInner />
    </Suspense>
  );
}
