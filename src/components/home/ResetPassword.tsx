'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import Button from '../Button';
import { Input } from '../Input';
import { useAuth } from '../../context/AuthContext';

/** The "forgot password" step. Takes the place of the sign-in form on the vendor, partner and admin pages. */
export default function ResetPassword({ email: typed, onBack }: { email: string; onBack: () => void }) {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail]     = useState(typed);
  const [sent, setSent]       = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await sendPasswordReset(email.trim());
      setSent(true);
    } catch {
      toast.error('Could not send the reset email. Check the address and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div>
        <h1 className="k-h2">{sent ? 'Check your inbox' : 'Reset password'}</h1>
        <p className="k-lede mt-4" role={sent ? 'status' : undefined}>
          {sent
            ? <>If <strong className="break-words font-medium text-ink">{email.trim()}</strong> has an account, a reset link is on its way. Check spam too.</>
            : 'Enter your email and we will send you a reset link.'}
        </p>
      </div>
      {!sent && (
        <form onSubmit={handleSubmit} className="space-y-6">
          <Input label="Email address" type="email" autoComplete="username" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" size="lg" loading={loading} className="w-full">Send reset link</Button>
        </form>
      )}
      <div className="k-join-row">
        <button type="button" onClick={onBack} className="link-draw text-[0.8125rem] text-ink">Back to sign in</button>
      </div>
    </>
  );
}

/** Plain words for a failed sign-in. */
export function signInError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'auth/network-request-failed') return 'No connection. Check your internet and try again.';
  if (code === 'auth/too-many-requests') return 'Too many tries. Wait a few minutes, then try again.';
  if (code === 'auth/user-disabled') return 'This account has been turned off. Contact us for help.';
  if (code.startsWith('auth/')) return 'That email and password do not match.';
  return 'Sign in failed. Please try again.';
}
