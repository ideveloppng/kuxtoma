import { InputHTMLAttributes, TextareaHTMLAttributes, forwardRef } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

const baseClass =
  'w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink transition-colors duration-150';

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, className = '', ...props },
  ref
) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label className="text-[10px] font-bold uppercase tracking-widest text-ink">
          {label}
        </label>
      )}
      <input ref={ref} className={`${baseClass} ${error ? 'border-danger/60' : ''} ${className}`} {...props} />
      {hint && !error && <p className="text-[11px] text-muted">{hint}</p>}
      {error && <p className="text-[11px] text-danger-strong">{error}</p>}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, className = '', ...props },
  ref
) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label className="text-[10px] font-bold uppercase tracking-widest text-ink">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        rows={4}
        className={`${baseClass} resize-none ${error ? 'border-danger/60' : ''} ${className}`}
        {...props}
      />
      {hint && !error && <p className="text-[11px] text-muted">{hint}</p>}
      {error && <p className="text-[11px] text-danger-strong">{error}</p>}
    </div>
  );
});

export default Input;
