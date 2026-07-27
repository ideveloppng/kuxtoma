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
          <div style={{ border: '1px solid #E5E5E5', background: '#fff', padding: '40px', maxWidth: '400px', width: '100%', textAlign: 'center' }}>
            <p style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.2em', color: '#737373', margin: '0 0 12px' }}>
              Critical error
            </p>
            <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#0A0A0A', margin: '0 0 16px' }}>
              Application error
            </h1>
            <p style={{ fontSize: '14px', color: '#737373', margin: '0 0 24px', lineHeight: 1.6 }}>
              A critical error occurred. Please refresh the page. If the problem
              continues, contact support.
            </p>
            <button
              onClick={reset}
              style={{ background: '#0A0A0A', color: '#fff', border: 'none', padding: '10px 24px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.2em', cursor: 'pointer' }}
            >
              Reload
            </button>
            {error.digest && (
              <p style={{ fontSize: '10px', color: '#AAAAAA', marginTop: '16px', fontFamily: 'monospace' }}>
                Error ID: {error.digest}
              </p>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
