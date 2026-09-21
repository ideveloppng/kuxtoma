'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getAnalytics, getOrdersForStore } from '../../../lib/firestore';
import type { DailyAnalytics } from '../../../lib/firestore';
import type { Store, Order } from '../../../lib/types';
import PageLoader from '../../../components/PageLoader';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sum(days: DailyAnalytics[], key: 'storeViews'): number;
function sum(days: DailyAnalytics[], key: 'productViews' | 'cartAdds'): number;
function sum(days: DailyAnalytics[], key: keyof DailyAnalytics): number {
  if (key === 'storeViews') {
    return days.reduce((acc, d) => acc + (d.storeViews ?? 0), 0);
  }
  return days.reduce((acc, d) => {
    const map = d[key] as Record<string, { count: number }>;
    return acc + Object.values(map ?? {}).reduce((s, v) => s + (v.count ?? 0), 0);
  }, 0);
}

interface ProductStat {
  id: string;
  name: string;
  views: number;
  cartAdds: number;
  unitsSold: number;
  conversion: number; // unitsSold / views — true purchase conversion
}

// Orders are counted as "completed" when they reach paid/processing/shipped/delivered.
// pending_payment and cancelled are excluded.
const COMPLETED_STATUSES = new Set(['paid', 'processing', 'ready', 'shipped', 'delivered']);

function aggregateProducts(days: DailyAnalytics[], orders: Order[]): ProductStat[] {
  const views:  Record<string, { name: string; count: number }> = {};
  const carts:  Record<string, { name: string; count: number }> = {};
  const sold:   Record<string, number> = {};

  for (const day of days) {
    for (const [id, v] of Object.entries(day.productViews ?? {})) {
      views[id] = { name: v.name, count: (views[id]?.count ?? 0) + v.count };
    }
    for (const [id, v] of Object.entries(day.cartAdds ?? {})) {
      carts[id] = { name: v.name, count: (carts[id]?.count ?? 0) + v.count };
    }
  }

  // Tally units sold from completed orders
  for (const order of orders) {
    if (!COMPLETED_STATUSES.has(order.status)) continue;
    for (const item of order.items ?? []) {
      sold[item.productId] = (sold[item.productId] ?? 0) + item.quantity;
    }
  }

  const ids = Array.from(new Set([...Object.keys(views), ...Object.keys(carts)]));
  return ids
    .map((id) => {
      const v = views[id]?.count ?? 0;
      const c = carts[id]?.count ?? 0;
      const s = sold[id] ?? 0;
      return {
        id,
        name: views[id]?.name ?? carts[id]?.name ?? id,
        views: v,
        cartAdds: c,
        unitsSold: s,
        conversion: v > 0 ? Math.round((s / v) * 100) : 0,
      };
    })
    .sort((a, b) => b.views - a.views);
}

// Fill in missing dates so the chart always shows a continuous range
function fillDates(days: DailyAnalytics[], range: number): DailyAnalytics[] {
  const map = Object.fromEntries(days.map((d) => [d.date, d]));
  const result: DailyAnalytics[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split('T')[0];
    result.push(map[key] ?? { date: key, storeViews: 0, productViews: {}, cartAdds: {} });
  }
  return result;
}

function shortDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="border border-[#E5E5E5] bg-white">
      <div className="px-5 py-3 border-b border-[#E5E5E5]">
        <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{label}</p>
      </div>
      <div className="px-5 py-4">
        <p className="text-3xl font-bold tracking-tighter text-[#0A0A0A]">{value}</p>
        {sub && <p className="text-[10px] text-[#AAAAAA] mt-1">{sub}</p>}
      </div>
    </div>
  );
}

// ─── Bar chart ────────────────────────────────────────────────────────────────

function BarChart({ data, label }: { data: { date: string; value: number }[]; label: string }) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="border border-[#E5E5E5] bg-white">
      <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{label}</p>
        <p className="text-[10px] text-[#AAAAAA]">Last 14 days</p>
      </div>
      <div className="px-5 py-5">
        <div className="flex items-end gap-1 h-32">
          {data.map((d) => (
            <div key={d.date} className="flex-1 flex flex-col items-center gap-1 group">
              <div className="relative w-full flex justify-center">
                {d.value > 0 && (
                  <span className="absolute -top-5 text-[9px] font-bold text-[#0A0A0A] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    {d.value}
                  </span>
                )}
                <div
                  className="w-full bg-accent transition-all"
                  style={{ height: `${Math.max((d.value / max) * 112, d.value > 0 ? 4 : 0)}px` }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-1 mt-2">
          {data.map((d, i) => (
            <div key={d.date} className="flex-1 text-center">
              {(i === 0 || i === Math.floor(data.length / 2) || i === data.length - 1) && (
                <p className="text-[8px] text-[#AAAAAA] leading-tight">{shortDate(d.date)}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type Period = '7' | '30';

export default function VendorAnalyticsPage() {
  const { user } = useAuth();
  const [store,   setStore]   = useState<Store | null>(null);
  const [data,    setData]    = useState<DailyAnalytics[]>([]);
  const [orders,  setOrders]  = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [period,  setPeriod]  = useState<Period>('30');

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) {
        const [analytics, storeOrders] = await Promise.all([
          getAnalytics(s.id, 30),
          getOrdersForStore(s.id),
        ]);
        setData(analytics);
        setOrders(storeOrders);
      }
      setLoading(false);
    });
  }, [user]);

  const days      = period === '7' ? 7 : 30;
  const chartDays = 14;

  // Slice to selected period
  const periodData = data.slice(-days);
  const chartData  = fillDates(data, chartDays).map((d) => ({ date: d.date, value: d.storeViews ?? 0 }));

  const totalVisits    = sum(periodData, 'storeViews');
  const totalViews     = sum(periodData, 'productViews');
  const totalCartAdds  = sum(periodData, 'cartAdds');

  // Conversion = completed orders / store visits (not cart adds / product views)
  const completedOrders = orders.filter((o) => COMPLETED_STATUSES.has(o.status));
  const conversionRate  = totalVisits > 0 ? ((completedOrders.length / totalVisits) * 100).toFixed(1) : '0';

  const products = aggregateProducts(periodData, orders);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <PageLoader />
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Analytics</h2>
        </div>
        {/* Period toggle */}
        <div className="flex border border-[#E5E5E5] bg-white">
          {(['7', '30'] as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 transition-colors ${
                period === p ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
              }`}
            >
              {p}d
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Store Visits"     value={totalVisits}   sub={`Last ${days} days`} />
        <StatCard label={store?.storeType === 'restaurant' ? 'Menu Views' : 'Product Views'}    value={totalViews}    sub={`Last ${days} days`} />
        <StatCard label="Add to Cart"      value={totalCartAdds} sub={`Last ${days} days`} />
        <StatCard label="Conversion Rate"  value={`${conversionRate}%`} sub="Store visits → Completed orders" />
      </div>

      {/* Store visits chart */}
      <BarChart
        data={chartData}
        label="Daily Store Visits"
      />

      {/* Top products table */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{store?.storeType === 'restaurant' ? 'Menu Performance' : 'Product Performance'}</p>
        </div>

        {products.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm text-[#737373]">No {store?.storeType === 'restaurant' ? 'menu' : 'product'} data yet. Data will appear as customers browse your store.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#E5E5E5]">
                  {[store?.storeType === 'restaurant' ? 'Item' : 'Product', 'Views', 'Cart Adds', store?.storeType === 'restaurant' ? 'Portions Sold' : 'Units Sold', 'Conversion'].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-[9px] font-bold uppercase tracking-widest text-[#737373]">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F9F9F9] transition-colors">
                    <td className="px-5 py-3 text-sm font-bold text-[#0A0A0A] max-w-[200px] truncate">
                      {p.name}
                    </td>
                    <td className="px-5 py-3 text-sm text-[#0A0A0A]">{p.views}</td>
                    <td className="px-5 py-3 text-sm text-[#0A0A0A]">{p.cartAdds}</td>
                    <td className="px-5 py-3 text-sm text-[#0A0A0A]">{p.unitsSold}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 max-w-[80px] h-1.5 bg-[#F0F0F0]">
                          <div
                            className="h-full bg-accent"
                            style={{ width: `${Math.min(p.conversion, 100)}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-[#0A0A0A] w-8 text-right">
                          {p.conversion}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {data.length === 0 && (
        <div className="border border-[#E5E5E5] bg-[#F9F9F9] px-5 py-4">
          <p className="text-[11px] text-[#737373]">
            Tracking is active. Data will start appearing here as soon as customers visit{' '}
            <span className="font-bold text-[#0A0A0A]">{store?.name ?? 'your store'}</span>.
          </p>
        </div>
      )}
    </div>
  );
}
