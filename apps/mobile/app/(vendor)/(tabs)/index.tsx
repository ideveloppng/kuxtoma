import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, getOrdersForStore, getProductsForStore,
  getVendorSubscriptionRequests, getActivePromosForPlan,
} from '../../../lib/firestore';
import { formatCurrency, formatDate } from '@kuxtoma/core';
import type { Store, Order, Product } from '@kuxtoma/core';
import { Screen, Card, Badge, Spinner, SectionHeader } from '../../../components/ui';
import { orderStatusBadge } from '../../../components/ui/Badge';

const PLAN_ORDER = ['starter', 'growth', 'premium', 'enterprise'];

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="flex-1 p-4 mr-2">
      <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">{label}</Text>
      <Text className="text-xl font-bold tracking-tight text-[#0A0A0A]">{value}</Text>
      {sub && <Text className="text-[10px] text-[#737373] mt-0.5">{sub}</Text>}
    </Card>
  );
}

export default function DashboardScreen() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [promo, setPromo] = useState<any>(null);
  const [nextPlan, setNextPlan] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    if (!user) return;
    const s = await getStoreByVendorId(user.uid);
    if (!s) { setLoading(false); return; }
    setStore(s);
    const [o, p] = await Promise.all([
      getOrdersForStore(s.id),
      getProductsForStore(s.id),
    ]);
    setOrders(o);
    setProducts(p);

    const planIdx = PLAN_ORDER.indexOf(s.plan ?? 'starter');
    const next = PLAN_ORDER[Math.min(planIdx + 1, PLAN_ORDER.length - 1)];
    if (next && next !== s.plan) {
      setNextPlan(next);
      const promos = await getActivePromosForPlan(next);
      if (promos.length > 0) setPromo(promos[0]);
    }
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  const revenue = orders
    .filter(o => ['paid','processing','shipped','delivered'].includes(o.status))
    .reduce((s, o) => s + (o.total ?? 0), 0);
  const pending = orders.filter(o => o.paymentMethod === 'bank_transfer' && o.status === 'pending_payment').length;
  const recentOrders = orders.slice(0, 5);

  if (loading) return <Spinner />;

  return (
    <Screen onRefresh={load} refreshing={refreshing}>
      {/* Store status */}
      {store && (
        <View className="mb-4">
          <Text className="text-2xl font-bold tracking-tight text-[#0A0A0A]" numberOfLines={1}>
            {store.name}
          </Text>
          <View className="flex-row items-center gap-2 mt-1">
            <Badge variant={store.status === 'approved' ? 'success' : store.status === 'pending' ? 'warning' : 'error'}>
              {store.status}
            </Badge>
            <Badge variant="neutral">{(store.plan ?? 'starter').toUpperCase()}</Badge>
          </View>
        </View>
      )}

      {/* Promo banner */}
      {promo && nextPlan && (
        <Card className="mb-4 p-4 border-accent/30 bg-[#F0F0FF]">
          <Text className="text-[9px] font-bold uppercase tracking-widest text-[#6B6CF4] mb-1">
            Limited Offer
          </Text>
          <Text className="text-sm font-bold text-[#0A0A0A] mb-2">
            {promo.description ?? `Upgrade to ${nextPlan} and save ${promo.type === 'percentage' ? promo.value + '%' : '₦' + promo.value.toLocaleString()} off`}
          </Text>
          <Text className="text-xs font-mono text-[#6B6CF4]">Code: {promo.code}</Text>
        </Card>
      )}

      {/* Bank transfer alert */}
      {pending > 0 && (
        <TouchableOpacity
          onPress={() => router.push('/(vendor)/(tabs)/orders')}
          className="bg-amber-50 border border-amber-200 p-4 mb-4"
        >
          <Text className="text-[10px] font-bold uppercase tracking-widest text-amber-700">
            {pending} pending bank transfer{pending > 1 ? 's' : ''} — tap to review
          </Text>
        </TouchableOpacity>
      )}

      {/* KPIs */}
      <SectionHeader title="Overview" />
      <View className="flex-row mb-2">
        <KpiCard label="Revenue" value={formatCurrency(revenue)} sub="paid orders" />
        <KpiCard label="Orders" value={String(orders.length)} sub="total" />
      </View>
      <View className="flex-row mb-5">
        <KpiCard label="Products" value={String(products.length)} sub="active" />
        <KpiCard label="Pending" value={String(orders.filter(o => o.status === 'pending_payment').length)} sub="awaiting payment" />
      </View>

      {/* No store setup prompt */}
      {!store && (
        <Card className="p-5">
          <Text className="text-sm font-bold text-[#0A0A0A] mb-1">Set up your store</Text>
          <Text className="text-sm text-[#737373] mb-4">Add your store name, logo, and details to start selling.</Text>
          <TouchableOpacity
            onPress={() => router.push('/(vendor)/settings/profile')}
            className="bg-[#0A0A0A] py-3 items-center"
          >
            <Text className="text-[11px] font-bold uppercase tracking-widest text-white">Complete Setup</Text>
          </TouchableOpacity>
        </Card>
      )}

      {/* Recent orders */}
      {recentOrders.length > 0 && (
        <>
          <SectionHeader
            title="Recent Orders"
            right={
              <TouchableOpacity onPress={() => router.push('/(vendor)/(tabs)/orders')}>
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">See All</Text>
              </TouchableOpacity>
            }
          />
          <Card>
            {recentOrders.map((order, i) => (
              <TouchableOpacity
                key={order.id}
                onPress={() => router.push(`/(vendor)/order/${order.id}?storeId=${store?.id}`)}
                className={`flex-row items-center justify-between p-4 ${i < recentOrders.length - 1 ? 'border-b border-[#F0F0F0]' : ''}`}
              >
                <View className="flex-1 mr-3">
                  <Text className="text-sm font-bold text-[#0A0A0A]" numberOfLines={1}>
                    {order.customerName || order.customerEmail}
                  </Text>
                  <Text className="text-[11px] text-[#737373] mt-0.5">{formatDate(order.createdAt as any)}</Text>
                </View>
                <View className="items-end gap-1">
                  <Text className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(order.total)}</Text>
                  <Badge variant={orderStatusBadge(order.status)}>{order.status.replace('_', ' ')}</Badge>
                </View>
              </TouchableOpacity>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
