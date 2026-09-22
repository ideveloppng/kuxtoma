'use client';

import PasswordInput from '../../../components/PasswordInput';
import AuthShell from '../../../components/AuthShell';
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
      <AuthShell
        headline="Almost there."
        sub="Confirm your email to activate your store."
        bannerHeadline="Verify your email"
      >
        <p className="field-label mb-3">Vendor Portal</p>
        <h1 className="mb-8 text-[clamp(1.9rem,4vw,2.6rem)] font-medium leading-none tracking-[-0.03em] text-ink">
          {isRecovery ? 'Complete your registration' : 'Check your inbox'}
        </h1>
        <form onSubmit={handleVerify} className="space-y-6">
          <p className="text-[0.9375rem] leading-relaxed text-muted">
            {isRecovery
              ? <>Your account was created but never fully activated. We sent a new 6-digit code to <strong className="text-ink">{verifyEmail}</strong>. Enter it to complete your registration.</>
              : <>We sent a 6-digit code to <strong className="text-ink">{verifyEmail}</strong>. Enter it below to verify your account. The code expires in 10 minutes.</>
            }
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
            disabled={resendLoading}
            className="w-full text-center text-[0.8125rem] font-medium uppercase tracking-[0.1em] text-muted transition-colors hover:text-ink disabled:opacity-40"
          >
            {resendLoading ? 'Sending…' : 'Resend code'}
          </button>
          {!isRecovery && (
            <p className="border-t border-hairline pt-4 text-center text-[0.8125rem] text-muted">
              Wrong email address?{' '}
              <button type="button" onClick={handleGoBack} className="font-medium text-ink hover:underline">
                Go back and correct it
              </button>
            </p>
          )}
        </form>
      </AuthShell>
    );
  }

  return (
    <>
      <AuthShell
        headline="The platform for ambitious vendors."
        sub="Join thousands of vendors already selling across Nigeria. Set up your store, accept payments, and manage orders from one dashboard."
        trust="Zero commission. Payments built in from day one."
        bannerHeadline={tab === 'register' ? 'Open your store' : 'Welcome back'}
      >
        <p className="field-label mb-3">Vendor Portal</p>
        <h1 className="mb-8 text-[clamp(1.9rem,4vw,2.6rem)] font-medium leading-none tracking-[-0.03em] text-ink">
          {tab === 'register' ? 'Open your store' : 'Welcome back'}
        </h1>

        {/* Tab switcher */}
        <div role="tablist" aria-label="Vendor portal" className="ui-round mb-6 inline-flex rounded-full bg-soft p-1">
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

        {/* Google sign-in */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={googleLoading}
          className="btn ui-round btn-secondary btn-lg w-full"
        >
          <span className="btn-label">
            {googleLoading ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <GoogleIcon />}
            Continue with Google
          </span>
        </button>
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-hairline" />
          <span className="field-label">or</span>
          <div className="h-px flex-1 bg-hairline" />
        </div>

        {/* ── Register form ── */}
        {tab === 'register' ? (
          <form onSubmit={handleRegister} className="space-y-6">
            <Input
              label="Full name" placeholder="Jane Doe"
              value={form.displayName} onChange={(e) => set('displayName', e.target.value)}
              error={errors.displayName}
            />
            <Input
              label="Email address" type="email" placeholder="you@example.com"
              value={form.email} onChange={(e) => set('email', e.target.value)}
              error={errors.email}
            />
            <PasswordInput
              label="Password" placeholder="Min. 8 characters"
              value={form.password} onChange={(e) => set('password', e.target.value)}
              error={errors.password}
            />
            <Input
              label="Phone number" type="tel" placeholder="+234..."
              value={form.phone} onChange={(e) => set('phone', e.target.value)}
              error={errors.phone}
            />

            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 flex-shrink-0 accent-ink"
              />
              <span className="text-[0.8125rem] leading-relaxed text-muted">
                I am an independent seller and take full responsibility for my store and transactions. I have read and agree to the{' '}
                <Link href="/legal/terms" target="_blank" className="link-draw font-medium text-ink">
                  Vendor Terms of Service
                </Link>.
              </span>
            </label>

            <Button type="submit" size="lg" loading={loading} disabled={!agreedToTerms} className="w-full">
              Create Account
            </Button>
            <p className="text-[0.8125rem] leading-relaxed text-muted">
              After creating your account, you will set up your store details to go live.
            </p>
          </form>
        ) : (

          /* ── Login form ── */
          <div className="space-y-6">
            <form onSubmit={handleLogin} className="space-y-6">
              <Input
                label="Email address" type="email" placeholder="you@example.com"
                value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)}
              />
              <div className="space-y-2">
                <PasswordInput
                  label="Password" placeholder="Your password"
                  value={loginPw} onChange={(e) => setLoginPw(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => { setShowForgot((v) => !v); setResetSent(false); setResetEmail(loginEmail); }}
                  className="link-draw text-[0.8125rem] text-muted"
                >
                  Forgot password?
                </button>
              </div>
              <Button type="submit" size="lg" loading={loading} className="w-full">Sign In</Button>
              <p className="text-[0.8125rem] text-muted">
                Don&apos;t have a store yet?{' '}
                <button type="button" onClick={() => setTab('register')} className="font-medium text-ink hover:underline">
                  Register here
                </button>
              </p>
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
                      type="email" required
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

        <div className="mt-8 flex flex-wrap items-center gap-5">
          <Link href="/legal/terms" className="link-draw text-[0.8125rem] text-muted">Terms</Link>
          <Link href="/legal/privacy" className="link-draw text-[0.8125rem] text-muted">Privacy</Link>
          <Link href="/contact" className="link-draw text-[0.8125rem] text-muted">Help</Link>
        </div>
      </AuthShell>

      {/* Google account-linking prompt */}
      {linkPrompt && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-5">
          <div className="modal-scrim absolute inset-0 bg-deep/50" onClick={() => { setLinkPrompt(null); setLinkPassword(''); }} />
          <div className="modal-panel ui-round relative w-full max-w-sm rounded-ui border border-hairline bg-page" role="dialog" aria-modal="true" aria-labelledby="link-title">
            <form onSubmit={handleLinkSubmit}>
              <div className="px-6 py-5">
                <p id="link-title" className="mb-2 text-lg font-medium tracking-tight text-ink">Account Already Exists</p>
                <p className="mb-4 text-sm leading-relaxed text-muted">
                  An account already exists for <strong className="text-ink">{linkPrompt.email}</strong> with a password.
                  Enter your password to sign in and link your Google account for next time.
                </p>
                <PasswordInput
                  label="Password" placeholder="Your password"
                  value={linkPassword} onChange={(e) => setLinkPassword(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-3 px-6 py-5">
                <Button type="button" variant="secondary" onClick={() => { setLinkPrompt(null); setLinkPassword(''); }} className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" loading={linkLoading} className="flex-1">
                  Sign In and Link
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default function VendorRegisterPage() {
  return (
    <Suspense>
      <VendorRegisterPageInner />
    </Suspense>
  );
}
