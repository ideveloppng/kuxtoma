'use client';

import Link from 'next/link';
import { IconBell } from './icons';

export default function NotificationBell({ hasNew }: { hasNew: boolean }) {
  return (
    <Link href="/vendor/notifications" aria-label={hasNew ? 'Notifications, something new' : 'Notifications'} className="kd-bell">
      <IconBell size={20} />
      {hasNew && <i />}
    </Link>
  );
}
