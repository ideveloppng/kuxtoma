'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Button from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import { signedHeaders } from '../../../../lib/signedHeaders';

async function call(method: 'GET' | 'PUT' | 'POST', body?: object): Promise<string> {
  const res = await fetch('/api/admin/alert-email', {
    method, headers: await signedHeaders(), ...(body && { body: JSON.stringify(body) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong');
  return data.email ?? '';
}

export default function AlertEmailCard() {
  const [email, setEmail] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy]   = useState<'' | 'load' | 'save' | 'test'>('load');

  useEffect(() => {
    call('GET')
      .then((e) => { setEmail(e); setSaved(e); })
      .catch(() => toast.error('Could not load the alert email'))
      .finally(() => setBusy(''));
  }, []);

  async function run(kind: 'save' | 'test') {
    setBusy(kind);
    try {
      if (kind === 'save') {
        const e = await call('PUT', { email });
        setEmail(e); setSaved(e);
        toast.success('Alert email saved');
      } else {
        toast.success(`Test sent to ${await call('POST')}`);
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy('');
    }
  }

  const changed = email.trim() !== saved;

  return (
    <form onSubmit={(e) => { e.preventDefault(); run('save'); }} className="rounded-ui border border-hairline bg-page">
      <div className="border-b border-hairline px-6 py-5">
        <p className="field-label text-ink">Your Alert Email</p>
        <p className="mt-1 text-[0.8125rem] text-muted">
          New shops, plan upgrades, influencer sign-ups and payout requests are sent here. Only admins can see it.
        </p>
      </div>
      <div className="flex flex-col gap-4 px-6 py-5 md:flex-row md:items-end">
        <div className="min-w-0 flex-1">
          <Input
            label="Send alerts to"
            type="email"
            placeholder={busy === 'load' ? 'Loading...' : 'you@example.com'}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy === 'load'}
            required
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={busy === 'save'} disabled={!changed || !!busy}>Save Email</Button>
          <Button type="button" variant="secondary" loading={busy === 'test'} disabled={changed || !saved || !!busy} onClick={() => run('test')}>
            Send a Test
          </Button>
        </div>
      </div>
    </form>
  );
}
