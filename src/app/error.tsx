'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[app/error]', error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-soft px-6">
      <div className="border border-hairline bg-page p-10 max-w-md w-full text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted mb-3">
          Something went wrong
        </p>
        <h1 className="text-2xl font-bold tracking-tighter text-ink mb-4">
          Unexpected error
        </h1>
        <p className="text-sm text-muted mb-6 leading-relaxed">
          We ran into a problem loading this page. The error has been logged. Try
          again — if it persists, contact support.
        </p>
        <button
          onClick={reset}
          className="bg-ink text-page px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-ink/90 transition-colors"
        >
          Try again
        </button>
        {error.digest && (
          <p className="text-[10px] text-muted mt-4 font-mono">
            Error ID: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}
