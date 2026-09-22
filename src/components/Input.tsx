'use client';

import { InputHTMLAttributes, TextareaHTMLAttributes, forwardRef, useEffect, useId, useRef } from 'react';

interface FieldProps {
  label?: string;
  error?: string;
  hint?: string;
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement>, FieldProps {}
interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldProps {}

/** Shake the control once each time an error appears. Skipped automatically under reduced motion (see globals.css). */
function useShakeOnError(error?: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!error || !el) return;
    el.classList.remove('field-shake');
    void el.offsetWidth; // restart the animation
    el.classList.add('field-shake');
    const done = () => el.classList.remove('field-shake');
    el.addEventListener('animationend', done, { once: true });
    return () => el.removeEventListener('animationend', done);
  }, [error]);
  return ref;
}

function ErrorMessage({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="field-error">
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-shrink-0">
        <circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16.2v.1" />
      </svg>
      {message}
    </p>
  );
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, className = '', id, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const shakeRef = useShakeOnError(error);
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="field ui-round flex flex-col gap-1.5" data-invalid={error ? 'true' : undefined}>
      {label && <label htmlFor={inputId} className="field-label">{label}</label>}
      <div ref={shakeRef} className="field-control">
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`field-input ${className}`}
          {...props}
        />
      </div>
      {hint && !error && <p id={`${inputId}-hint`} className="field-hint">{hint}</p>}
      {error && <ErrorMessage id={`${inputId}-error`} message={error} />}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, className = '', id, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const shakeRef = useShakeOnError(error);
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="field ui-round flex flex-col gap-1.5" data-invalid={error ? 'true' : undefined}>
      {label && <label htmlFor={inputId} className="field-label">{label}</label>}
      <div ref={shakeRef} className="field-control">
        <textarea
          ref={ref}
          id={inputId}
          rows={4}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`field-input ${className}`}
          {...props}
        />
      </div>
      {hint && !error && <p id={`${inputId}-hint`} className="field-hint">{hint}</p>}
      {error && <ErrorMessage id={`${inputId}-error`} message={error} />}
    </div>
  );
});

export default Input;
