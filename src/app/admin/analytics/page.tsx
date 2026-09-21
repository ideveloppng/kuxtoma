'use client';
import { useEffect, useState } from 'react';
import {
  getAllStores,
  getAllOrders,
  getAllInfluencers,
  getAllInfluencerCommissions,
  getStoresWithCustomDomains,
  getSubscriptionRequests,
  formatDate,
} from '../../../lib/firestore';
import type { Store, Order, Influencer, InfluencerCommission, SubscriptionRequest } from '../../../lib/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number) {
  return `₦${n.toLocaleString('en-NG')}`;
}

function pct(part: number, total: number) {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="border border-[#E5E5E5] bg-white px-5 py-5">
      <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">{label}</p>
      <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{value}</p>
      {sub && <p className="text-[11px] text-[#737373] mt-1">{sub}</p>}
    </div>
  );
}

function SectionHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-4">
      <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-0.5">{title}</p>
      {sub && <p className="text-[11px] text-[#737373]">{sub}</p>}
    </div>
  );
}

function BarRow({ label, count, total, color = 'bg-[#0A0A0A]' }: { label: string; count: number; total: number; color?: string }) {
  const p = pct(count, total);
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="text-[12px] text-[#0A0A0A] w-28 shrink-0 font-medium">{label}</span>
      <div className="flex-1 h-1.5 bg-[#F0F0F0] overflow-hidden">
        <div className={`h-full ${color} transition-all`} style={{ width: `${p}%` }} />
      </div>
      <span className="text-[12px] font-bold text-[#0A0A0A] w-8 text-right">{count}</span>
      <span className="text-[11px] text-[#737373] w-8 text-right">{p}%</span>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminAnalyticsPage() {
  const [stores, setStores]         = useState<Store[]>([]);
  const [orders, setOrders]         = useState<Order[]>([]);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [commissions, setCommissions] = useState<InfluencerCommission[]>([]);
  const [domainStores, setDomainStores] = useState<Store[]>([]);
  const [subRequests, setSubRequests]  = useState<SubscriptionRequest[]>([]);
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    Promise.all([
      getAllStores(),
      getAllOrders(),
      getAllInfluencers(),
      getAllInfluencerCommissions(),
      getStoresWithCustomDomains(),
      getSubscriptionRequests(),
    ]).then(([s, o, inf, com, ds, sr]) => {
      setStores(s);
      setOrders(o);
      setInfluencers(inf);
      setCommissions(com);
      setDomainStores(ds);
      setSubRequests(sr);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Overview</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Analytics</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="border border-[#E5E5E5] bg-white px-5 py-5 animate-pulse">
              <div className="h-2 bg-[#E5E5E5] w-24 mb-3" />
              <div className="h-7 bg-[#E5E5E5] w-16" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── Vendor stats ─────────────────────────────────────────────────────────────
  const totalVendors     = stores.length;
  const approvedVendors  = stores.filter((s) => s.status === 'approved').length;
  const pendingVendors   = stores.filter((s) => s.status === 'pending').length;
  const suspendedVendors = stores.filter((s) => s.status === 'suspended').length;
  const rejectedVendors  = stores.filter((s) => s.status === 'rejected').length;

  const planCounts = stores.reduce<Record<string, number>>((acc, s) => {
    const plan = s.plan ?? 'starter';
    acc[plan] = (acc[plan] ?? 0) + 1;
    return acc;
  }, {});

  // Category breakdown
  const categoryCounts = stores
    .filter((s) => s.status === 'approved')
    .reduce<Record<string, number>>((acc, s) => {
      const cat = s.category || 'Uncategorised';
      acc[cat] = (acc[cat] ?? 0) + 1;
      return acc;
    }, {});
  const topCategories = Object.entries(categoryCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8);

  // New vendors this month
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const newVendorsThisMonth = stores.filter(
    (s) => s.createdAt?.toDate?.() >= startOfMonth,
  ).length;

  // ── Order stats ───────────────────────────────────────────────────────────────
  const totalOrders   = orders.length;
  const totalGMV      = orders.reduce((sum, o) => sum + (o.total ?? 0), 0);
  const deliveredOrders   = orders.filter((o) => o.status === 'delivered').length;
  const cancelledOrders   = orders.filter((o) => o.status === 'cancelled').length;
  const pendingPaymentOrders = orders.filter((o) => o.status === 'pending_payment').length;
  const processingOrders  = orders.filter((o) => o.status === 'processing' || o.status === 'ready').length;
  const shippedOrders     = orders.filter((o) => o.status === 'shipped').length;
  const paidOrders        = orders.filter((o) => o.status === 'paid').length;

  const onlineOrders       = orders.filter((o) => o.paymentMethod === 'online').length;
  const bankTransferOrders = orders.filter((o) => o.paymentMethod === 'bank_transfer').length;
  const onlineRevenue      = orders.filter((o) => o.paymentMethod === 'online').reduce((s, o) => s + o.total, 0);
  const bankRevenue        = orders.filter((o) => o.paymentMethod === 'bank_transfer').reduce((s, o) => s + o.total, 0);

  const newOrdersThisMonth = orders.filter(
    (o) => o.createdAt?.toDate?.() >= startOfMonth,
  ).length;

  // Top stores by revenue
  const storeRevenue = orders.reduce<Record<string, { storeId: string; total: number; count: number }>>((acc, o) => {
    if (!acc[o.storeId]) acc[o.storeId] = { storeId: o.storeId, total: 0, count: 0 };
    acc[o.storeId].total += o.total ?? 0;
    acc[o.storeId].count += 1;
    return acc;
  }, {});
  const topStores = Object.values(storeRevenue)
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)
    .map((sr) => ({
      ...sr,
      store: stores.find((s) => s.id === sr.storeId),
    }));

  // ── Domain stats ─────────────────────────────────────────────────────────────
  const domainPending     = domainStores.filter((s) => s.customDomainStatus === 'pending').length;
  const domainConfiguring = domainStores.filter((s) => s.customDomainStatus === 'configuring').length;
  const domainActive      = domainStores.filter((s) => s.customDomainStatus === 'active').length;
  const domainFailed      = domainStores.filter((s) => s.customDomainStatus === 'failed').length;

  // ── Influencer stats ──────────────────────────────────────────────────────────
  const totalInfluencers    = influencers.length;
  const activeInfluencers   = influencers.filter((i) => i.status === 'active').length;
  const totalCommissions    = commissions.reduce((s, c) => s + c.commissionAmount, 0);
  const paidCommissions     = commissions.filter((c) => c.status === 'paid').reduce((s, c) => s + c.commissionAmount, 0);
  const pendingCommissions  = commissions.filter((c) => c.status === 'pending' || c.status === 'confirmed').reduce((s, c) => s + c.commissionAmount, 0);

  // ── Subscription requests ─────────────────────────────────────────────────────
  const pendingSubs  = subRequests.filter((r) => r.status === 'pending').length;
  const approvedSubs = subRequests.filter((r) => r.status === 'approved').length;

  // ── Recent items ──────────────────────────────────────────────────────────────
  const recentVendors = [...stores]
    .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))
    .slice(0, 6);
  const recentOrders = [...orders]
    .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))
    .slice(0, 6);

  const STATUS_COLOR: Record<string, string> = {
    approved:   'text-green-700 bg-green-50 border-green-200',
    pending:    'text-amber-700 bg-amber-50 border-amber-200',
    suspended:  'text-red-700 bg-red-50 border-red-200',
    rejected:   'text-[#737373] bg-[#F5F5F5] border-[#E5E5E5]',
    delivered:  'text-green-700 bg-green-50 border-green-200',
    paid:       'text-blue-700 bg-blue-50 border-blue-200',
    processing: 'text-indigo-700 bg-indigo-50 border-indigo-200',
    shipped:    'text-purple-700 bg-purple-50 border-purple-200',
    cancelled:  'text-red-700 bg-red-50 border-red-200',
    pending_payment: 'text-amber-700 bg-amber-50 border-amber-200',
  };

  function Badge({ status }: { status: string }) {
    return (
      <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 border inline-block ${STATUS_COLOR[status] ?? 'bg-[#F5F5F5] text-[#737373] border-[#E5E5E5]'}`}>
        {status.replace(/_/g, ' ')}
      </span>
    );
  }

  return (
    <div className="space-y-8 max-w-6xl">

      {/* Header */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Overview</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Analytics</h2>
        <p className="text-[11px] text-[#737373] mt-1">Platform-wide data across all vendors, orders, and activity.</p>
      </div>

      {/* ── KPI Cards ── */}
      <div>
        <SectionHeader title="Platform Overview" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="Total Vendors"    value={totalVendors}          sub={`${newVendorsThisMonth} new this month`} />
          <StatCard label="Active Vendors"   value={approvedVendors}       sub={`${pendingVendors} pending review`} />
          <StatCard label="Total Orders"     value={totalOrders.toLocaleString()} sub={`${newOrdersThisMonth} this month`} />
          <StatCard label="Gross Revenue"    value={fmt(totalGMV)}         sub={`${deliveredOrders} orders delivered`} />
          <StatCard label="Online Payments"  value={fmt(onlineRevenue)}    sub={`${onlineOrders} orders`} />
          <StatCard label="Bank Transfers"   value={fmt(bankRevenue)}      sub={`${bankTransferOrders} orders`} />
          <StatCard label="Influencers"      value={totalInfluencers}      sub={`${activeInfluencers} active`} />
          <StatCard label="Custom Domains"   value={domainStores.length}   sub={`${domainActive} live`} />
        </div>
      </div>

      {/* ── Vendor Health + Plan Distribution ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Vendor status */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Vendor Status</p>
          </div>
          <div className="px-5 py-4 divide-y divide-[#F5F5F5]">
            <BarRow label="Approved"  count={approvedVendors}  total={totalVendors} color="bg-green-500" />
            <BarRow label="Pending"   count={pendingVendors}   total={totalVendors} color="bg-amber-400" />
            <BarRow label="Suspended" count={suspendedVendors} total={totalVendors} color="bg-red-400" />
            <BarRow label="Rejected"  count={rejectedVendors}  total={totalVendors} color="bg-[#CCCCCC]" />
          </div>
        </div>

        {/* Plan distribution */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Plan Distribution</p>
          </div>
          <div className="px-5 py-4 divide-y divide-[#F5F5F5]">
            <BarRow label="Starter"  count={planCounts['starter'] ?? 0}  total={totalVendors} color="bg-[#737373]" />
            <BarRow label="Growth"   count={planCounts['growth'] ?? 0}   total={totalVendors} color="bg-[#6B6CF4]" />
            <BarRow label="Premium"  count={planCounts['premium'] ?? 0}  total={totalVendors} color="bg-[#7C3AED]" />
            {Object.entries(planCounts)
              .filter(([p]) => !['starter', 'growth', 'premium'].includes(p))
              .map(([p, c]) => <BarRow key={p} label={p} count={c} total={totalVendors} />)}
          </div>
        </div>
      </div>

      {/* ── Order Breakdown ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Orders by status */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Orders by Status</p>
            <p className="text-[11px] text-[#737373] mt-0.5">{totalOrders.toLocaleString()} total orders</p>
          </div>
          <div className="px-5 py-4 divide-y divide-[#F5F5F5]">
            <BarRow label="Delivered"       count={deliveredOrders}      total={totalOrders} color="bg-green-500" />
            <BarRow label="Shipped"         count={shippedOrders}        total={totalOrders} color="bg-purple-400" />
            <BarRow label="Processing"      count={processingOrders}     total={totalOrders} color="bg-indigo-400" />
            <BarRow label="Paid"            count={paidOrders}           total={totalOrders} color="bg-blue-400" />
            <BarRow label="Pend. Payment"   count={pendingPaymentOrders} total={totalOrders} color="bg-amber-400" />
            <BarRow label="Cancelled"       count={cancelledOrders}      total={totalOrders} color="bg-red-400" />
          </div>
        </div>

        {/* Payment methods */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Payment Methods</p>
            <p className="text-[11px] text-[#737373] mt-0.5">Revenue split by payment type</p>
          </div>
          <div className="px-5 py-4 space-y-6">
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-[12px] font-bold text-[#0A0A0A]">Online Payment</span>
                <span className="text-[12px] text-[#737373]">{onlineOrders} orders</span>
              </div>
              <div className="h-2 bg-[#F0F0F0] overflow-hidden mb-1">
                <div className="h-full bg-[#6B6CF4]" style={{ width: `${pct(onlineOrders, totalOrders)}%` }} />
              </div>
              <p className="text-[13px] font-bold text-[#0A0A0A]">{fmt(onlineRevenue)}</p>
            </div>
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-[12px] font-bold text-[#0A0A0A]">Bank Transfer</span>
                <span className="text-[12px] text-[#737373]">{bankTransferOrders} orders</span>
              </div>
              <div className="h-2 bg-[#F0F0F0] overflow-hidden mb-1">
                <div className="h-full bg-[#0A0A0A]" style={{ width: `${pct(bankTransferOrders, totalOrders)}%` }} />
              </div>
              <p className="text-[13px] font-bold text-[#0A0A0A]">{fmt(bankRevenue)}</p>
            </div>
            <div className="border-t border-[#E5E5E5] pt-4">
              <div className="flex justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#737373]">Total GMV</span>
                <span className="text-[15px] font-bold text-[#0A0A0A]">{fmt(totalGMV)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Top Stores by Revenue ── */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Top Stores by Revenue</p>
        </div>
        {topStores.length === 0 ? (
          <p className="px-5 py-8 text-[11px] text-[#737373]">No order data yet.</p>
        ) : (
          <div className="divide-y divide-[#F5F5F5]">
            {/* Table header */}
            <div className="grid grid-cols-[1fr_100px_110px_80px] gap-4 px-5 py-3">
              {['Store', 'Plan', 'Revenue', 'Orders'].map((h) => (
                <p key={h} className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">{h}</p>
              ))}
            </div>
            {topStores.map(({ storeId, store, total, count }) => (
              <div key={storeId} className="grid grid-cols-[1fr_100px_110px_80px] gap-4 px-5 py-3 items-center">
                <div>
                  <p className="text-[13px] font-bold text-[#0A0A0A]">{store?.name ?? storeId.slice(0, 10)}</p>
                  <p className="text-[11px] text-[#737373]">{store?.vendorEmail ?? ''}</p>
                </div>
                <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 border inline-block
                  ${store?.plan === 'premium' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                    store?.plan === 'growth'  ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                    'bg-[#F5F5F5] text-[#737373] border-[#E5E5E5]'}`}>
                  {store?.plan ?? 'starter'}
                </span>
                <p className="text-[13px] font-bold text-[#0A0A0A]">{fmt(total)}</p>
                <p className="text-[13px] text-[#737373]">{count}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Store Categories + Subscription Requests ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Categories */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Vendors by Category</p>
            <p className="text-[11px] text-[#737373] mt-0.5">Approved stores only</p>
          </div>
          <div className="px-5 py-4 divide-y divide-[#F5F5F5]">
            {topCategories.length === 0
              ? <p className="text-[11px] text-[#737373] py-4">No data yet.</p>
              : topCategories.map(([cat, count]) => (
                  <BarRow key={cat} label={cat} count={count} total={approvedVendors} />
                ))
            }
          </div>
        </div>

        {/* Subscription requests */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Plan Upgrade Requests</p>
            <p className="text-[11px] text-[#737373] mt-0.5">{subRequests.length} total requests</p>
          </div>
          <div className="px-5 py-4 divide-y divide-[#F5F5F5]">
            <BarRow label="Pending"  count={pendingSubs}  total={subRequests.length} color="bg-amber-400" />
            <BarRow label="Approved" count={approvedSubs} total={subRequests.length} color="bg-green-500" />
            <BarRow label="Rejected" count={subRequests.filter((r) => r.status === 'rejected').length} total={subRequests.length} color="bg-red-400" />
          </div>
          <div className="px-5 py-4 border-t border-[#E5E5E5] bg-[#FAFAFA]">
            <p className="text-[11px] text-[#737373]">
              {pendingSubs > 0
                ? <span className="text-amber-700 font-bold">{pendingSubs} request{pendingSubs !== 1 ? 's' : ''} awaiting review</span>
                : 'No pending requests'}
            </p>
          </div>
        </div>
      </div>

      {/* ── Custom Domains + Influencers ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Custom domains */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Custom Domains</p>
            <p className="text-[11px] text-[#737373] mt-0.5">{domainStores.length} total requests</p>
          </div>
          <div className="px-5 py-4 divide-y divide-[#F5F5F5]">
            <BarRow label="Active"      count={domainActive}      total={domainStores.length} color="bg-green-500" />
            <BarRow label="Configuring" count={domainConfiguring} total={domainStores.length} color="bg-blue-400" />
            <BarRow label="Pending"     count={domainPending}     total={domainStores.length} color="bg-amber-400" />
            <BarRow label="Failed"      count={domainFailed}      total={domainStores.length} color="bg-red-400" />
          </div>
          {domainPending > 0 && (
            <div className="px-5 py-3 border-t border-[#E5E5E5] bg-amber-50">
              <p className="text-[11px] text-amber-700 font-bold">
                {domainPending} domain{domainPending !== 1 ? 's' : ''} waiting for activation
              </p>
            </div>
          )}
        </div>

        {/* Influencer commissions */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Influencer Programme</p>
            <p className="text-[11px] text-[#737373] mt-0.5">{totalInfluencers} influencers · {commissions.length} commission events</p>
          </div>
          <div className="px-5 py-4 space-y-3">
            {[
              { label: 'Total Earned',  value: fmt(totalCommissions),   sub: 'all-time commissions' },
              { label: 'Paid Out',      value: fmt(paidCommissions),    sub: 'transferred to influencers' },
              { label: 'Outstanding',   value: fmt(pendingCommissions), sub: 'pending / confirmed' },
            ].map(({ label, value, sub }) => (
              <div key={label} className="flex items-start justify-between py-2 border-b border-[#F5F5F5] last:border-0">
                <div>
                  <p className="text-[12px] font-bold text-[#0A0A0A]">{label}</p>
                  <p className="text-[11px] text-[#737373]">{sub}</p>
                </div>
                <p className="text-[14px] font-bold text-[#0A0A0A]">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Recent Activity ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Recent vendor registrations */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Recent Vendor Registrations</p>
          </div>
          {recentVendors.length === 0
            ? <p className="px-5 py-8 text-[11px] text-[#737373]">No vendors yet.</p>
            : (
              <div className="divide-y divide-[#F5F5F5]">
                {recentVendors.map((s) => (
                  <div key={s.id} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[#0A0A0A] truncate">{s.name}</p>
                      <p className="text-[11px] text-[#737373] truncate">{s.vendorEmail}</p>
                      <p className="text-[10px] text-[#AAAAAA]">{formatDate(s.createdAt)}</p>
                    </div>
                    <Badge status={s.status} />
                  </div>
                ))}
              </div>
            )
          }
        </div>

        {/* Recent orders */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Recent Orders</p>
          </div>
          {recentOrders.length === 0
            ? <p className="px-5 py-8 text-[11px] text-[#737373]">No orders yet.</p>
            : (
              <div className="divide-y divide-[#F5F5F5]">
                {recentOrders.map((o) => {
                  const store = stores.find((s) => s.id === o.storeId);
                  return (
                    <div key={o.id} className="px-5 py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-[#0A0A0A] truncate">{o.customerName}</p>
                        <p className="text-[11px] text-[#737373] truncate">{store?.name ?? o.storeId.slice(0, 10)}</p>
                        <p className="text-[10px] text-[#AAAAAA]">{formatDate(o.createdAt)}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <p className="text-[13px] font-bold text-[#0A0A0A]">{fmt(o.total)}</p>
                        <Badge status={o.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          }
        </div>
      </div>

    </div>
  );
}
