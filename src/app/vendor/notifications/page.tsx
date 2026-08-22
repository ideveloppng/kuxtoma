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
    <>
      {/* ── Desktop ── */}
      <div className="hidden lg:block space-y-6 w-full">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Notifications</h2>
        </div>
        <div className="border border-[#E5E5E5] bg-white">
          {loading ? (
            <div className="px-5 py-8 text-sm text-center text-[#737373]">Loading...</div>
          ) : notifications.length === 0 ? (
            <div className="px-5 py-8 text-sm text-center text-[#737373]">You&apos;re all caught up — no pending notifications.</div>
          ) : (
            <div className="divide-y divide-[#E5E5E5]">
              {notifications.map((n) => (
                <Link key={n.id} href={n.href} className="px-5 py-4 flex items-center gap-4 hover:bg-[#F5F5F5] transition-colors">
                  <span className="w-9 h-9 flex items-center justify-center bg-[#F5F5F5] text-[#0A0A0A] flex-shrink-0">{n.icon}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0A0A0A] truncate">{n.title}</p>
                    <p className="text-[11px] text-[#737373] mt-0.5">{n.subtitle}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Mobile ── */}
      <div className="lg:hidden -mx-4 -mt-6 px-4 pt-4">
        <div className="bg-white rounded-2xl border border-hairline overflow-hidden">
          {loading ? (
            <div className="px-4 py-8 text-sm text-center text-muted">Loading…</div>
          ) : notifications.length === 0 ? (
            <div className="px-4 py-8 text-sm text-center text-muted">You&apos;re all caught up — no pending notifications.</div>
          ) : (
            <div className="divide-y divide-hairline">
              {notifications.map((n) => (
                <Link key={n.id} href={n.href} className="px-4 py-3.5 flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-surface flex items-center justify-center text-ink flex-shrink-0">{n.icon}</span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-ink truncate">{n.title}</p>
                    <p className="text-[11px] text-muted mt-0.5">{n.subtitle}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
