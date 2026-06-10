// Fire-and-forget email helper — never throws, logs failures silently.
export async function sendEmail(type: string, data: Record<string, unknown>): Promise<void> {
  try {
    await fetch('/api/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, data }),
    });
  } catch (err) {
    console.error('[sendEmail]', type, err);
  }
}
