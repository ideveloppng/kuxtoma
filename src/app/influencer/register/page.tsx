'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../../../../config/firebase';
import { createInfluencerAccount, getUser } from '../../../lib/firestore';
import { useAuth } from '../../../context/AuthContext';
import { sendEmail } from '../../../lib/sendEmail';
import toast from 'react-hot-toast';

type Tab = 'register' | 'login';

const PERKS = [
  { label: 'Earn commissions',    desc: 'Get paid a percentage of every plan a referred vendor subscribes to.' },
  { label: 'Real-time dashboard', desc: 'Track referrals, commissions, and payout status from your own portal.' },
  { label: 'Monthly payouts',     desc: 'Confirmed commissions are paid directly to your Nigerian bank account.' },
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
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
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
          className="w-full border border-[#E5E5E5] px-4 py-3 pr-11 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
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
    </div>
  );
}

export default function InfluencerRegisterPage() {
  const router = useRouter();
  const { refreshProfile, sendPasswordReset } = useAuth();
  const [tab, setTab]       = useState<Tab>('register');
  const [loading, setLoading] = useState(false);

  // Register fields
  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [phone, setPhone]       = useState('');
  const [password, setPassword] = useState('');

  // Login fields
  const [loginEmail, setLoginEmail]       = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Forgot password
  const [showForgot,   setShowForgot]   = useState(false);
  const [resetEmail,   setResetEmail]   = useState('');
  const [resetSent,    setResetSent]    = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Agreement
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Email verification step
  const [verifyStep,    setVerifyStep]    = useState(false);
  const [verifyUid,     setVerifyUid]     = useState('');
  const [verifyEmail,   setVerifyEmail]   = useState('');
  const [verifyCode,    setVerifyCode]    = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);

  async function handlePasswordReset(e: FormEvent) {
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

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    if (!agreedToTerms) {
      toast.error('Please read and accept the Partner Agreement to continue.');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      const referralCode = await createInfluencerAccount(cred.user.uid, email.trim(), name.trim(), phone.trim() || undefined);
      await refreshProfile();
      sendEmail('admin_new_influencer', { influencerName: name.trim(), influencerEmail: email.trim(), referralCode });
      sendEmail('influencer_welcome',   { influencerName: name.trim(), influencerEmail: email.trim(), referralCode });
      // Send verification code — await so the code is in-flight before we show the step
      try {
        await fetch('/api/send-verification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid: cred.user.uid, email: email.trim(), displayName: name.trim(), role: 'influencer' }),
        });
      } catch {
        toast.error('Could not send verification email — use Resend code below.');
      }
      setVerifyUid(cred.user.uid);
      setVerifyEmail(email.trim());
      setVerifyStep(true);
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code === 'auth/email-already-in-use') {
        toast.error('An account with this email already exists. Please sign in.');
        setLoginEmail(email);
        setTab('login');
      } else if (code === 'auth/invalid-email') {
        toast.error('Invalid email address.');
      } else if (code === 'auth/weak-password') {
        toast.error('Password is too weak. Use at least 8 characters.');
      } else {
        toast.error('Sign-up failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: FormEvent) {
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
      router.push('/influencer');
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
        body: JSON.stringify({ uid: verifyUid, email: verifyEmail, displayName: name.trim(), role: 'influencer' }),
      });
      setVerifyCode('');
      toast.success('New code sent. Check your inbox.');
    } catch {
      toast.error('Could not resend. Please try again.');
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);

      // If auth succeeded but there's no Firestore profile (e.g. the Firestore write
      // failed during a previous registration attempt), recreate it now.
      const existingProfile = await getUser(cred.user.uid);
      if (!existingProfile) {
        await createInfluencerAccount(
          cred.user.uid,
          cred.user.email ?? loginEmail.trim(),
          cred.user.displayName ?? loginEmail.trim(),
        );
      }

      // Ensure AuthContext has the latest profile before navigating so the layout
      // doesn't see profile=null and immediately sign the user out.
      await refreshProfile();
      router.push('/influencer');
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code?.startsWith('auth/')) {
        toast.error('Invalid email or password.');
      } else {
        toast.error('Sign in failed. Please try again.');
      }
    } finally {
      setLoading(false);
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
                  <h2 className="text-xl font-bold tracking-tighter text-[#0A0A0A] mb-1">Check your inbox</h2>
                  <p className="text-sm text-[#737373] leading-relaxed">
                    We sent a 6-digit code to <strong className="text-[#0A0A0A]">{verifyEmail}</strong>. Enter it below to verify your account. The code expires in 10 minutes.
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
                  className="w-full bg-accent text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {verifyLoading && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
                  Verify & Continue
                </button>
                <button
                  type="button"
                  onClick={handleResendCode}
                  className="w-full text-center text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                >
                  Resend code
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">

      {/* ── Left panel ──────────────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[44%] xl:w-1/2 flex-shrink-0 sticky top-0 h-screen flex-col overflow-hidden">
        <Image
          src="https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&w=1200&q=80"
          alt=""
          fill
          className="object-cover grayscale"
          priority
        />
        <div className="absolute inset-0 bg-black/80" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

        <div className="relative z-10 flex flex-col justify-between h-full px-10 xl:px-14 py-10">
          <Link href="/" className="w-fit"><Image src="/logo-white.png" alt="Kuxtoma" width={100} height={28} className="h-6 w-auto object-contain" /></Link>

          <div className="max-w-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40 mb-5">Partner Programme</p>
            <h2 className="text-3xl xl:text-4xl font-bold tracking-tighter text-white leading-tight mb-5">
              Earn by referring<br />vendors to Kuxtoma.
            </h2>
            <p className="text-sm text-white/50 leading-relaxed">
              Join our partner programme and get paid every time a vendor you refer subscribes to a paid plan. No cap on earnings.
            </p>
          </div>

          <div className="space-y-6">
            <div className="space-y-4">
              {PERKS.map((p) => (
                <div key={p.label} className="flex items-start gap-3">
                  <div className="w-5 h-5 bg-white flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg width="10" height="10" viewBox="0 0 12 10" fill="none">
                      <path d="M1 5l3.5 3.5L11 1" stroke="#000" strokeWidth="1.8" strokeLinecap="square"/>
                    </svg>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-white">{p.label}</p>
                    <p className="text-[11px] text-white/40 mt-0.5">{p.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-white/10 pt-5">
              <p className="text-sm text-white/60 italic leading-relaxed mb-3">
                &ldquo;I referred three vendors in my first month and earned more than I expected. The dashboard makes it easy to track everything.&rdquo;
              </p>
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 bg-gradient-to-br from-emerald-400 to-teal-300 flex items-center justify-center flex-shrink-0">
                  <span className="text-[9px] font-bold text-white">TA</span>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white">Tunde A.</p>
                  <p className="text-[10px] text-white/40">Content Creator, Lagos</p>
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
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Partner Portal</p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tighter text-[#0A0A0A]">
                {tab === 'register' ? 'Join the programme' : 'Welcome back'}
              </h1>
            </div>

            {/* Tab switcher */}
            <div className="flex border border-[#E5E5E5] bg-white mb-6 w-fit">
              {(['register', 'login'] as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 transition-colors ${
                    tab === t ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
                  }`}
                >
                  {t === 'register' ? 'Register' : 'Sign In'}
                </button>
              ))}
            </div>

            {/* ── Register form ── */}
            {tab === 'register' && (
              <form onSubmit={handleRegister} className="border border-[#E5E5E5] bg-white">
                <div className="px-6 py-4 border-b border-[#E5E5E5]">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Account Details</p>
                </div>
                <div className="px-6 py-5 space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Email Address</label>
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                      Phone Number <span className="text-[#737373] normal-case tracking-normal font-normal text-[11px]">(optional)</span>
                    </label>
                    <input
                      type="tel"
                      placeholder="+234..."
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
                    />
                  </div>
                  <PasswordInput
                    label="Password"
                    placeholder="Min. 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <div className="px-6 py-5 border-t border-[#E5E5E5] space-y-4">
                  {/* Agreement checkbox */}
                  <label className="flex items-start gap-3 cursor-pointer group">
                    <div className="relative flex-shrink-0 mt-0.5">
                      <input
                        type="checkbox"
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="sr-only"
                      />
                      <div
                        className={`w-4 h-4 border flex items-center justify-center transition-colors ${
                          agreedToTerms ? 'bg-accent border-accent' : 'bg-white border-[#CCCCCC] group-hover:border-accent'
                        }`}
                      >
                        {agreedToTerms && (
                          <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
                            <path d="M1 3.5l2.5 2.5L8 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] text-[#737373] leading-relaxed">
                      I have read and agree to the{' '}
                      <Link
                        href="/partners/agreement"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#0A0A0A] underline underline-offset-2 hover:no-underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Partner Agreement
                      </Link>
                      . I understand the commission structure, hold period, payout terms, and partner obligations.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading || !agreedToTerms}
                    className="w-full bg-accent text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
                  >
                    {loading && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
                    Create Partner Account
                  </button>
                  <p className="text-[10px] text-[#737373] text-center leading-relaxed">
                    A unique referral code is generated automatically. No monthly fee.
                  </p>
                </div>
              </form>
            )}

            {/* ── Login form ── */}
            {tab === 'login' && (
              <div className="border border-[#E5E5E5] bg-white">
                <form onSubmit={handleLogin}>
                  <div className="px-6 py-4 border-b border-[#E5E5E5]">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Partner Login</p>
                  </div>
                  <div className="px-6 py-5 space-y-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Email Address</label>
                      <input
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <PasswordInput
                        label="Password"
                        placeholder="Your password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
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
                  <div className="px-6 py-5 border-t border-[#E5E5E5]">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full bg-accent text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
                    >
                      {loading && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
                      Sign In
                    </button>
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
                        <input
                          type="email"
                          required
                          placeholder="Enter your email address"
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                          className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors"
                        />
                        <button
                          type="submit"
                          disabled={resetLoading}
                          className="w-full bg-accent text-white py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors disabled:opacity-40"
                        >
                          {resetLoading ? 'Sending…' : 'Send Reset Link'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
