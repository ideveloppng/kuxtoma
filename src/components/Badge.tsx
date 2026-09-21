type BadgeVariant = 'active' | 'neutral' | 'warning' | 'error' | 'info';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  active: 'bg-accent text-white',
  neutral: 'border border-[#E5E5E5] text-[#737373]',
  warning: 'border border-warning text-warning',
  error: 'border border-danger text-danger',
  info: 'border border-[#0A0A0A] text-[#0A0A0A]',
};

export default function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap px-1.5 py-0.5 sm:px-3 sm:py-1 text-[8px] sm:text-[9px] font-bold uppercase tracking-widest ${variantClasses[variant]} ${className}`}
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
