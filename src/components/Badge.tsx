type BadgeVariant = 'active' | 'neutral' | 'warning' | 'error' | 'info';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

// Semantics: active = success (paid, delivered, live), warning = pending or scheduled,
// error = cancelled or rejected, info = accent, neutral = everything else.
const variantClasses: Record<BadgeVariant, string> = {
  active: 'bg-success/15 text-success-strong',
  neutral: 'bg-soft text-muted',
  warning: 'bg-warning/15 text-warning-strong',
  error: 'bg-danger/10 text-danger-strong',
  info: 'bg-accent/10 text-accent-strong',
};

export default function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`ui-round inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[0.7rem] font-medium uppercase tracking-[0.1em] ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function orderStatusBadge(status: string) {
  const map: Record<string, BadgeVariant> = {
    pending_payment: 'warning',
    paid: 'info',
    processing: 'info',
    ready: 'active',
    shipped: 'neutral',
    delivered: 'active',
    cancelled: 'error',
  };
  return map[status] ?? 'neutral';
}

export function storeStatusBadge(status: string) {
  const map: Record<string, BadgeVariant> = {
    pending: 'warning',
    approved: 'active',
    suspended: 'error',
    rejected: 'error',
  };
  return map[status] ?? 'neutral';
}
