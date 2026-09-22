'use client';

import { InputHTMLAttributes, forwardRef, useEffect, useId, useRef, useState } from 'react';

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  error?: string;
  hint?: string;
}

/**
 * The one password field for the whole app: same look as Input, plus a show and hide eye.
 * Defined at module level (never inside another component) so typing never loses focus.
 */
const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(
  { label, error, hint, className = '', id, ...props },
  ref
) {
  const [visible, setVisible] = useState(false);
  const autoId = useId();
  const inputId = id ?? autoId;
  const shakeRef = useRef<HTMLDivElement>(null);
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  useEffect(() => {
    const el = shakeRef.current;
    if (!error || !el) return;
    el.classList.remove('field-shake');
    void el.offsetWidth;
    el.classList.add('field-shake');
    const done = () => el.classList.remove('field-shake');
    el.addEventListener('animationend', done, { once: true });
    return () => el.removeEventListener('animationend', done);
  }, [error]);

  return (
    <div className="field ui-round flex flex-col gap-1.5" data-invalid={error ? 'true' : undefined}>
      {label && <label htmlFor={inputId} className="field-label">{label}</label>}
      <div ref={shakeRef} className="field-control">
        <input
          ref={ref}
          id={inputId}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`field-input pr-11 ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {visible ? (
              <>
                <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </>
            ) : (
              <>
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      </div>
      {hint && !error && <p id={`${inputId}-hint`} className="field-hint">{hint}</p>}
      {error && (
        <p id={`${inputId}-error`} role="alert" className="field-error">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-shrink-0">
            <circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16.2v.1" />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
});

export default PasswordInput;
