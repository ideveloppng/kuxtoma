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
    <div className="min-h-screen flex items-center justify-center bg-[#F5F5F5] px-6">
      <div className="border border-[#E5E5E5] bg-white p-10 max-w-md w-full text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#737373] mb-3">
          Something went wrong
        </p>
        <h1 className="text-2xl font-bold tracking-tighter text-[#0A0A0A] mb-4">
          Unexpected error
        </h1>
        <p className="text-sm text-[#737373] mb-6 leading-relaxed">
          We ran into a problem loading this page. The error has been logged. Try
          again — if it persists, contact support.
        </p>
        <button
          onClick={reset}
          className="bg-[#0A0A0A] text-white px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-[#222] transition-colors"
        >
          Try again
        </button>
        {error.digest && (
          <p className="text-[10px] text-[#AAAAAA] mt-4 font-mono">
            Error ID: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}
