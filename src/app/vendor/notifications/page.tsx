'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore, formatCurrency, formatDate } from '../../../lib/firestore';
import type { Store, Order } from '../../../lib/types';
import { IconCreditCard, IconClock } from '../../../components/vendor/icons';

type Notification = {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  href: string;
};

export default function VendorNotificationsPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) setOrders(await getOrdersForStore(s.id));
      setLoading(false);
    });
  }, [user]);

  const pending = orders.filter((o) => o.status === 'pending_payment');
  const notifications: Notification[] = pending.map((o) => ({
    id: o.id,
    icon: o.paymentMethod === 'bank_transfer' ? <IconCreditCard size={17} /> : <IconClock size={17} />,
    title: o.paymentMethod === 'bank_transfer'
      ? `Bank transfer from ${o.customerName} needs verification`
      : `Payment pending from ${o.customerName}`,
    subtitle: `${formatCurrency(o.total)} · ${formatDate(o.createdAt)}`,
    href: `/vendor/orders?id=${o.id}`,
  }));

  return (
    <div className="space-y-4 w-full">
      <div>
        <h1 className="kd-title">Notifications</h1>
        <p className="text-muted">{notifications.length ? `${notifications.length} thing${notifications.length > 1 ? 's' : ''} to look at.` : 'Orders and payments that need you show up here.'}</p>
      </div>
      <div className="kd-card">
        {loading ? (
          <div className="px-5 py-8 text-sm text-center text-muted">Loading...</div>
        ) : notifications.length === 0 ? (
          <div className="px-5 py-8 text-sm text-center text-muted">You&apos;re all caught up, no pending notifications.</div>
        ) : (
          <div className="kd-rows is-wrap">
            {notifications.map((n) => (
              <Link key={n.id} href={n.href}>
                <i>{n.icon}</i>
                <span><b>{n.title}</b><small>{n.subtitle}</small></span>
                <em className="is-main">Open</em>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
