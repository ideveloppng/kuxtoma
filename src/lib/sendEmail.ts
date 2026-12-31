import { signedHeaders } from './signedHeaders';

// Fire-and-forget email helper — never throws, logs failures.
export async function sendEmail(type: string, data: Record<string, unknown>): Promise<void> {
  try {
    const res = await fetch('/api/email', {
      method: 'POST',
      headers: await signedHeaders(),
      body: JSON.stringify({ type, data }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error('[sendEmail]', type, res.status, body);
    }
  } catch (err) {
    console.error('[sendEmail]', type, err);
  }
}
