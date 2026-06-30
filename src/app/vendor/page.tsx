'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore, getProductsForStore, getVendorSubscriptionRequests, createStore, checkSlugAvailable, setUser } from '../../lib/firestore';
import type { Store, Order, Product, SubscriptionRequest } from '../../lib/types';
import Badge, { orderStatusBadge, storeStatusBadge } from '../../components/Badge';
import { formatDate, formatCurrency } from '../../lib/firestore';
import Link from 'next/link';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../config/firebase';
import Button from '../../components/Button';
import { Input } from '../../components/Input';
import toast from 'react-hot-toast';

const CATEGORIES = [
  'Fashion & Apparel', 'Electronics', 'Food & Beverages', 'Health & Beauty',
  'Home & Garden', 'Sports & Outdoors', 'Books & Education', 'Arts & Crafts', 'Other',
];

function CompleteSetup({ onDone }: { onDone: (store: Store) => void }) {
  const { user, profile } = useAuth();
  const [form, setForm] = useState({ storeName: '', category: '', contactPhone: '', taxId: '' });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.storeName.trim() || !form.category || !form.contactPhone.trim()) {
      toast.error('Please fill in all required fields.');
      return;
    }
    if (!user || !profile) return;
    setSubmitting(true);
    try {
      let logoUrl: string | undefined;
      if (logoFile) {
        const logoRef = ref(storage, `vendor-logos/${user.uid}/logo`);
        await uploadBytes(logoRef, logoFile);
        logoUrl = await getDownloadURL(logoRef);
      }

      let slug = form.storeName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      if (!(await checkSlugAvailable(slug))) {
        let n = 2;
        while (!(await checkSlugAvailable(`${slug}-${n}`))) n++;
        slug = `${slug}-${n}`;
      }

      const storeId = await createStore({
        vendorId: user.uid,
        vendorEmail: profile.email ?? '',
        name: form.storeName.trim(),
        slug,
        description: '',
        category: form.category,
        contactEmail: profile.email ?? '',
        contactPhone: form.contactPhone.trim(),
        status: 'pending',
        taxId: form.taxId || undefined,
        logoUrl,
        enableOnlinePayments: false,
        enableBankTransfer: true,
        plan: 'starter',
        planStatus: 'active',
      });

      await setUser(user.uid, { storeId }, 'vendor');

      const newStore = await import('../../lib/firestore').then((m) => m.getStore(storeId));
      toast.success('Store application submitted! Pending admin approval.');
      if (newStore) onDone(newStore);
    } catch (err) {
      console.error('[complete-setup]', err);
      toast.error('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-lg">
      <div className="border border-amber-400 bg-amber-50 px-5 py-4 mb-6">
        <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700 mb-1">Store Setup Incomplete</p>
        <p className="text-sm text-amber-800">
          Your account was created but your store was not set up. Complete the form below to submit your store for approval.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-4 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Store Details</p>
        </div>
        <div className="px-6 py-5 space-y-4">
          <Input
            label="Store Name" placeholder="My Awesome Store" required
            value={form.storeName} onChange={(e) => setForm((p) => ({ ...p, storeName: e.target.value }))}
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Category</label>
            <select
              value={form.category} required
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
            >
              <option value="">Select category</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <Input
            label="Phone Number" type="tel" placeholder="+234..." required
            value={form.contactPhone} onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))}
          />
          <Input
            label="Tax ID / RC Number (optional)" placeholder="RC123456"
            value={form.taxId} onChange={(e) => setForm((p) => ({ ...p, taxId: e.target.value }))}
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
              Store Logo <span className="text-[#737373] normal-case tracking-normal font-normal text-[11px]">(optional)</span>
            </label>
            <input
              type="file" accept="image/*"
              onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
              className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-accent file:mr-4 file:border-0 file:bg-accent file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
            />
          </div>
        </div>
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={submitting} className="w-full justify-center">
            Submit Store Application
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function VendorDashboard() {
  const { user, profile } = useAuth();
  const [store, setStore]       = useState<Store | null>(null);
  const [orders, setOrders]     = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading]   = useState(true);
  const [pendingUpgrade, setPendingUpgrade] = useState<SubscriptionRequest | null>(null);

  useEffect(() => {
    if (!user) return;
    async function load() {
      const s = await getStoreByVendorId(user!.uid);
      setStore(s);
      if (s) {
        const [o, p, reqs] = await Promise.all([
          getOrdersForStore(s.id),
          getProductsForStore(s.id),
          getVendorSubscriptionRequests(user!.uid),
        ]);
        setOrders(o);
        setProducts(p);
        setPendingUpgrade(reqs.find((r) => r.status === 'pending') ?? null);
      }
      setLoading(false);
    }
    load();
  }, [user]);

  const revenue = orders
    .filter((o) => ['paid', 'processing', 'shipped', 'delivered'].includes(o.status))
    .reduce((acc, o) => acc + o.total, 0);
  const pendingOrders = orders.filter((o) => o.status === 'pending_payment').length;
  const pendingBankTransfers = orders.filter(
    (o) => o.status === 'pending_payment' && o.paymentMethod === 'bank_transfer'
  ).length;

  if (!loading && !store) {
    return (
      <div className="space-y-6 w-full">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Complete Setup</h2>
        </div>
        <CompleteSetup onDone={(s) => setStore(s)} />
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
            {loading ? 'Loading...' : store?.name ?? 'My Store'}
          </h2>
        </div>
        {store && (
          <div className="flex items-center gap-3">
            <Badge variant={storeStatusBadge(store.status)}>{store.status}</Badge>
            {store.status === 'approved' && (
              <Link
                href={store.subdomain ? `https://${store.subdomain}.kuxtoma.com` : `/${store.slug}`}
                target="_blank"
                className="flex items-center gap-2 bg-accent text-white px-3 py-2 sm:px-4 sm:py-2.5 text-[10px] font-bold uppercase tracking-[0.18em] hover:bg-accent/80 transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="hidden sm:inline">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
                </svg>
                Visit Store
              </Link>
            )}
          </div>
        )}
      </div>

      {store?.status === 'pending' && (
        <div className="border border-amber-400 bg-amber-50 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-600 mb-1">Pending Approval</p>
          <p className="text-sm text-amber-700">
            Your store application is under review. You will be able to add products and receive orders once approved by an admin.
          </p>
        </div>
      )}

      {store?.status === 'suspended' && (
        <div className="border border-red-400 bg-red-50 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-red-600 mb-1">Store Suspended</p>
          <p className="text-sm text-red-700">
            Your store has been suspended. Contact platform support to resolve this.
          </p>
        </div>
      )}

      {/* Plan banner */}
      {store && (
        <div className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          pendingUpgrade ? 'border border-amber-400 bg-amber-50' : 'border border-[#E5E5E5] bg-white'
        }`}>
          <div className="flex items-center gap-3">
            <div>
              <p className={`text-[9px] font-bold uppercase tracking-widest mb-0.5 ${pendingUpgrade ? 'text-amber-700' : 'text-[#737373]'}`}>
                Current Plan
              </p>
              <p className={`text-sm font-bold capitalize ${pendingUpgrade ? 'text-amber-900' : 'text-[#0A0A0A]'}`}>
                {store.plan ?? 'Starter'}
              </p>
            </div>
            <span className={`px-2 py-1 text-[8px] font-bold uppercase tracking-widest ${
              pendingUpgrade           ? 'bg-amber-200 text-amber-800' :
              store.planStatus === 'overdue'   ? 'bg-amber-100 text-amber-700' :
              store.planStatus === 'cancelled' ? 'bg-red-100 text-red-600' :
              'bg-accent text-white'
            }`}>
              {pendingUpgrade ? 'Pending Approval' : (store.planStatus ?? 'Active')}
            </span>
          </div>
          {pendingUpgrade ? (
            <div className="flex items-center gap-2">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <p className="text-[11px] text-amber-700">
                Upgrade to <span className="font-bold capitalize">{pendingUpgrade.requestedPlan}</span> is awaiting payment confirmation.
              </p>
            </div>
          ) : (store.plan ?? 'starter') !== 'enterprise' && (
            <Link
              href="/vendor/plan"
              className="bg-accent text-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] hover:bg-accent/80 transition-colors whitespace-nowrap"
            >
              {(store.plan ?? 'starter') === 'starter' ? 'Upgrade Plan →' : 'Manage Plan →'}
            </Link>
          )}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', value: loading ? '—' : formatCurrency(revenue) },
          { label: 'Total Orders', value: loading ? '—' : orders.length },
          { label: 'Pending Payment', value: loading ? '—' : pendingOrders },
          { label: 'Active Products', value: loading ? '—' : products.filter((p) => p.isActive).length },
        ].map((s) => (
          <div key={s.label} className="border border-[#E5E5E5] bg-white">
            <div className="px-5 py-4 border-b border-[#E5E5E5]">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">{s.label}</p>
            </div>
            <div className="px-5 py-5">
              <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Bank transfer verification alert */}
      {pendingBankTransfers > 0 && (
        <div className="border border-[#E5E5E5] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
              {pendingBankTransfers} Bank Transfer{pendingBankTransfers > 1 ? 's' : ''} Awaiting Verification
            </p>
            <p className="text-sm text-[#737373] mt-0.5">Review uploaded receipts and confirm payment.</p>
          </div>
          <Link
            href="/vendor/orders"
            className="bg-accent text-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors"
          >
            Review
          </Link>
        </div>
      )}

      {/* Recent Orders */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Recent Orders</p>
          <Link href="/vendor/orders" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">
            View All →
          </Link>
        </div>
        {loading ? (
          <div className="px-5 py-8 text-sm text-center text-[#737373]">Loading...</div>
        ) : orders.length === 0 ? (
          <div className="px-5 py-8 text-sm text-center text-[#737373]">No orders yet.</div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {orders.slice(0, 6).map((order) => (
              <Link
                key={order.id}
                href={`/vendor/orders?id=${order.id}`}
                className="px-5 py-3 flex items-center justify-between hover:bg-[#F5F5F5] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0A0A0A] truncate">{order.customerName}</p>
                  <p className="text-[11px] text-[#737373]">
                    {order.items.length} item{order.items.length > 1 ? 's' : ''} · {formatDate(order.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                  <p className="text-xs sm:text-sm font-bold">{formatCurrency(order.total)}</p>
                  <div className="flex-shrink-0">
                    <Badge variant={orderStatusBadge(order.status)}>{order.status.replace('_', ' ')}</Badge>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
