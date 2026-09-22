'use client';

import PasswordInput from '../../../components/PasswordInput';
import AuthShell from '../../../components/AuthShell';
import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../../../../config/firebase';
import { createInfluencerAccount, getUser } from '../../../lib/firestore';
import { useAuth } from '../../../context/AuthContext';
import { sendEmail } from '../../../lib/sendEmail';
import { Input } from '../../../components/Input';
import Button from '../../../components/Button';
import toast from 'react-hot-toast';

type Tab = 'register' | 'login';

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
      <AuthShell
        headline="Almost there."
        sub="Confirm your email to activate your partner account."
        bannerHeadline="Verify your email"
      >
        <p className="field-label mb-3">Partner Portal</p>
        <h1 className="mb-8 text-[clamp(1.9rem,4vw,2.6rem)] font-medium leading-none tracking-[-0.03em] text-ink">Check your inbox</h1>
        <form onSubmit={handleVerify} className="space-y-6">
          <p className="text-[0.9375rem] leading-relaxed text-muted">
            We sent a 6-digit code to <strong className="text-ink">{verifyEmail}</strong>. Enter it below to verify your account. The code expires in 10 minutes.
          </p>
          <div className="flex flex-col gap-1.5">
            <label className="field-label" htmlFor="verify-code">Verification code</label>
            <input
              id="verify-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="ui-round w-full rounded-ui border border-field bg-page px-4 py-4 text-center text-3xl font-medium tracking-[0.5em] text-ink tnum placeholder:text-muted focus:border-ink focus:outline-none"
              autoFocus
            />
          </div>
          <Button type="submit" size="lg" loading={verifyLoading} disabled={verifyCode.length !== 6} className="w-full">
            Verify and Continue
          </Button>
          <button
            type="button"
            onClick={handleResendCode}
            className="w-full text-center text-[0.8125rem] font-medium uppercase tracking-[0.1em] text-muted transition-colors hover:text-ink"
          >
            Resend code
          </button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      headline="Earn by referring vendors to Kuxtoma."
      sub="Join our partner programme and get paid every time a vendor you refer subscribes to a paid plan. No cap on earnings."
      trust="30% commission. Paid monthly to your bank account."
      bannerHeadline={tab === 'register' ? 'Join the programme' : 'Welcome back'}
    >
      <p className="field-label mb-3">Partner Portal</p>
      <h1 className="mb-8 text-[clamp(1.9rem,4vw,2.6rem)] font-medium leading-none tracking-[-0.03em] text-ink">
        {tab === 'register' ? 'Join the programme' : 'Welcome back'}
      </h1>

      {/* Tab switcher */}
      <div role="tablist" aria-label="Partner portal" className="ui-round mb-6 inline-flex rounded-full bg-soft p-1">
        {(['register', 'login'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-[2.25rem] rounded-full px-5 text-[0.8125rem] font-medium transition-colors duration-200 ${
              tab === t ? 'bg-ink text-page' : 'text-muted hover:text-ink'
            }`}
          >
            {t === 'register' ? 'Register' : 'Sign In'}
          </button>
        ))}
      </div>

      {/* ── Register form ── */}
      {tab === 'register' && (
        <form onSubmit={handleRegister} className="space-y-6">
          <Input label="Full name" required placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Email address" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input
            label="Phone number"
            hint="Optional"
            type="tel" placeholder="+234..." value={phone} onChange={(e) => setPhone(e.target.value)}
          />
          <PasswordInput label="Password" placeholder="Min. 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 flex-shrink-0 accent-ink"
            />
            <span className="text-[0.8125rem] leading-relaxed text-muted">
              I have read and agree to the{' '}
              <Link
                href="/partners/agreement"
                target="_blank"
                rel="noopener noreferrer"
                className="link-draw font-medium text-ink"
                onClick={(e) => e.stopPropagation()}
              >
                Partner Agreement
              </Link>
              . I understand the commission structure, hold period, payout terms, and partner obligations.
            </span>
          </label>

          <Button type="submit" size="lg" loading={loading} disabled={!agreedToTerms} className="w-full">
            Create Partner Account
          </Button>
          <p className="text-center text-[0.8125rem] leading-relaxed text-muted">
            A unique referral code is generated automatically. No monthly fee.
          </p>
        </form>
      )}

      {/* ── Login form ── */}
      {tab === 'login' && (
        <div className="space-y-6">
          <form onSubmit={handleLogin} className="space-y-6">
            <Input label="Email address" type="email" required placeholder="you@example.com" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} />
            <div className="space-y-2">
              <PasswordInput label="Password" placeholder="Your password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} />
              <button
                type="button"
                onClick={() => { setShowForgot((v) => !v); setResetSent(false); setResetEmail(loginEmail); }}
                className="link-draw text-[0.8125rem] text-muted"
              >
                Forgot password?
              </button>
            </div>
            <Button type="submit" size="lg" loading={loading} className="w-full">Sign In</Button>
          </form>

          {showForgot && (
            <div className="ui-round rounded-ui border border-hairline bg-soft p-5">
              {resetSent ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-ink">Check your inbox</p>
                  <p className="text-[0.8125rem] text-muted">
                    A password reset link has been sent to <strong>{resetEmail}</strong>. Check your spam folder if you don&apos;t see it.
                  </p>
                  <button
                    onClick={() => { setShowForgot(false); setResetSent(false); }}
                    className="link-draw text-[0.8125rem] font-medium text-muted"
                  >
                    ← Back to sign in
                  </button>
                </div>
              ) : (
                <form onSubmit={handlePasswordReset} className="space-y-3">
                  <p className="field-label">Reset password</p>
                  <Input
                    type="email"
                    required
                    placeholder="Enter your email address"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                  />
                  <Button type="submit" loading={resetLoading} size="sm" className="w-full">
                    Send Reset Link
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </AuthShell>
  );
}
