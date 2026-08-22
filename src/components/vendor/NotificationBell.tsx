'use client';

import Link from 'next/link';
import { IconBell } from './icons';

type NotificationBellProps = {
  hasNew: boolean;
  /** Dark = for use on the dark mobile header; light = for use on the white desktop header. */
  variant?: 'dark' | 'light';
  className?: string;
};

export default function NotificationBell({ hasNew, variant = 'dark', className = '' }: NotificationBellProps) {
  return (
    <Link
      href="/vendor/notifications"
      aria-label="Notifications"
      className={`relative w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${
        variant === 'dark' ? 'bg-white/10 text-white' : 'bg-surface text-ink'
      } ${className}`}
    >
      <IconBell size={17} />
      {hasNew && (
        <span
          className={`absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-danger border-2 ${
            variant === 'dark' ? 'border-panel-dark' : 'border-white'
          }`}
        />
      )}
    </Link>
  );
}
