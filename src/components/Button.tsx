import { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'destructive' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

// Full class names on purpose: Tailwind only keeps component classes it can find as literal strings.
const VARIANT: Record<Variant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  destructive: 'btn-destructive',
  ghost: 'btn-ghost',
};
const SIZE: Record<Size, string> = { sm: 'btn-sm', md: 'btn-md', lg: 'btn-lg' };

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Adds a trailing arrow that nudges right on hover. */
  arrow?: boolean;
  children: ReactNode;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  arrow = false,
  disabled,
  children,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      // Taps are ignored while loading by disabling the control. aria-busy announces the state.
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`btn ui-round ${VARIANT[variant]} ${SIZE[size]} ${className}`}
      {...props}
    >
      <span className="btn-label">
        {children}
        {arrow && (
          <svg className="btn-arrow" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        )}
      </span>
      {loading && (
        <>
          <span className="btn-spinner" aria-hidden="true" />
          <span className="sr-only">Loading</span>
        </>
      )}
    </button>
  );
}
