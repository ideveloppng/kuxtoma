'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { usePathname } from 'next/navigation';

type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button, for delete/sign-out/irreversible actions. */
  destructive?: boolean;
};

type ConfirmState = ConfirmOptions & { resolve: (value: boolean) => void };

const ConfirmContext = createContext<(options: ConfirmOptions) => Promise<boolean>>(
  async () => false
);

export function useConfirm() {
  return useContext(ConfirmContext);
}

export default function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<ConfirmState | null>(null);
  const vendorStyled = !!pathname?.startsWith('/vendor') && pathname !== '/vendor/register';

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setState({ ...options, resolve });
    });
  }, []);

  function close(result: boolean) {
    state?.resolve(result);
    setState(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => close(false)} />
          <div
            className={`relative w-full max-w-sm bg-white shadow-2xl ${vendorStyled ? 'rounded-2xl' : ''}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <div className="px-6 pt-6 pb-2">
              <p id="confirm-title" className={`text-base font-bold mb-2 ${vendorStyled ? 'text-ink' : 'text-[#0A0A0A]'}`}>
                {state.title}
              </p>
              <p className={`text-sm leading-relaxed ${vendorStyled ? 'text-muted' : 'text-[#737373]'}`}>
                {state.message}
              </p>
            </div>
            <div className="px-6 py-5 flex items-center gap-3">
              <button
                autoFocus
                onClick={() => close(true)}
                className={`flex-1 px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest text-white transition-colors ${
                  vendorStyled ? 'rounded-xl' : ''
                } ${state.destructive ? 'bg-red-600 hover:bg-red-700' : 'bg-black hover:bg-black/80'}`}
              >
                {state.confirmLabel ?? 'Confirm'}
              </button>
              <button
                onClick={() => close(false)}
                className={`flex-1 px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest border border-[#E5E5E5] text-[#737373] hover:text-[#0A0A0A] transition-colors ${
                  vendorStyled ? 'rounded-xl' : ''
                }`}
              >
                {state.cancelLabel ?? 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
