'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[global-error]', error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, background: '#F5F5F5', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div role="alert" style={{ border: '1px solid #E5E5E5', borderRadius: '8px', background: '#fff', padding: '40px', maxWidth: '400px', width: '100%', textAlign: 'center' }}>
            <p style={{ fontSize: '12px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.14em', color: '#737373', margin: '0 0 12px' }}>
              Critical error
            </p>
            <h1 style={{ fontSize: '24px', fontWeight: 500, letterSpacing: '-0.01em', color: '#0A0A0A', margin: '0 0 16px' }}>
              Application error
            </h1>
            <p style={{ fontSize: '14px', color: '#737373', margin: '0 0 24px', lineHeight: 1.6 }}>
              A critical error occurred. Please refresh the page. If the problem
              continues, contact support.
            </p>
            <button
              onClick={reset}
              style={{ background: '#0A0A0A', color: '#fff', border: 'none', borderRadius: '9999px', padding: '12px 24px', fontSize: '13px', fontWeight: 500, cursor: 'pointer' }}
            >
              Reload
            </button>
            {error.digest && (
              <p style={{ fontSize: '12px', color: '#737373', marginTop: '16px', fontFamily: 'monospace' }}>
                Error ID: {error.digest}
              </p>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
