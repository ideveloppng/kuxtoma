'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Button from './Button';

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

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ConfirmState | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusTo = useRef<HTMLElement | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      returnFocusTo.current = document.activeElement as HTMLElement | null;
      setState({ ...options, resolve });
    });
  }, []);

  const close = useCallback((result: boolean) => {
    setState((current) => {
      current?.resolve(result);
      return null;
    });
    // Hand focus back to whatever opened the dialog.
    const target = returnFocusTo.current;
    if (target && typeof target.focus === 'function') requestAnimationFrame(() => target.focus());
  }, []);

  // Escape closes; Tab stays inside the dialog; focus moves in on open.
  useEffect(() => {
    if (!state) return;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.preventDefault(); close(false); return; }
      if (e.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const firstEl = items[0], lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [state, close]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="modal-scrim absolute inset-0 bg-deep/50" onClick={() => close(false)} />
          <div
            ref={panelRef}
            className="modal-panel ui-round relative w-full max-w-sm rounded-ui border border-hairline bg-page"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
          >
            <div className="px-6 pt-6 pb-2">
              <p id="confirm-title" className="mb-2 text-lg font-medium tracking-tight text-ink">{state.title}</p>
              <p id="confirm-message" className="text-sm leading-relaxed text-muted">{state.message}</p>
            </div>
            <div className="flex items-center gap-3 px-6 py-5">
              <Button
                onClick={() => close(true)}
                variant={state.destructive ? 'destructive' : 'primary'}
                className="flex-1"
              >
                {state.confirmLabel ?? 'Confirm'}
              </Button>
              <Button onClick={() => close(false)} variant="secondary" className="flex-1">
                {state.cancelLabel ?? 'Cancel'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
