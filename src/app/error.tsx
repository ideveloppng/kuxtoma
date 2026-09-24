'use client';

import { useEffect } from 'react';
import Button from '../components/Button';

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
    <div className="flex min-h-screen items-center justify-center bg-soft px-6">
      <div role="alert" className="w-full max-w-md rounded-ui border border-hairline bg-page p-10 text-center">
        <p className="field-label mb-3">Something went wrong</p>
        <h1 className="mb-4 text-2xl font-medium tracking-tight text-ink">
          Unexpected error
        </h1>
        <p className="mb-6 text-sm leading-relaxed text-muted">
          We ran into a problem loading this page. The error has been logged. Try
          again, and if it persists, contact support.
        </p>
        <Button onClick={reset}>Try again</Button>
        {error.digest && (
          <p className="mt-4 font-mono text-[0.75rem] text-muted">
            Error ID: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}
