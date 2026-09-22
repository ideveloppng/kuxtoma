import { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Share, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, getOrdersForStore, getProductsForStore, getActivePromosForPlan,
} from '../../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import type { Store, Order, Product } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';

const PLAN_ORDER = ['starter', 'growth', 'premium', 'enterprise'];

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function relativeTime(ts: any): string {
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  const now = new Date();
  const diffMins = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
  const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const dDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (dDay.getTime() === today.getTime()) return `Today, ${timeStr}`;
  if (dDay.getTime() === yesterday.getTime()) return `Yesterday, ${timeStr}`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getInitials(name: string): string {
  return name.split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase();
}

// Status uses semantic color only for the left bar — everything else stays neutral
const STATUS_CFG: Record<string, { label: string; bar: string }> = {
  pending_payment: { label: 'Pending',    bar: '#F59E0B' },
  paid:            { label: 'Paid',       bar: '#6B6CF4' },
  processing:      { label: 'Processing', bar: '#6B6CF4' },
  shipped:         { label: 'Shipped',    bar: '#6B6CF4' },
  delivered:       { label: 'Delivered',  bar: '#10B981' },
  cancelled:       { label: 'Cancelled',  bar: '#EF4444' },
};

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
  const [sharing, setSharing] = useState(false);

  async function load() {
    if (!user) return;
    const s = await getStoreByVendorId(user.uid);
    if (!s) { setLoading(false); setRefreshing(false); return; }
    setStore(s);
    const [o, p] = await Promise.all([getOrdersForStore(s.id), getProductsForStore(s.id)]);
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

  useFocusEffect(useCallback(() => { load(); }, [user]));

  const PAID = ['paid', 'processing', 'ready', 'shipped', 'delivered'];
  const now = new Date();
  const startThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const getDate = (ts: any) => ts?.toDate ? ts.toDate() : new Date(ts);

  const thisMonthRev = orders
    .filter(o => getDate(o.createdAt) >= startThisMonth && PAID.includes(o.status))
    .reduce((s, o) => s + (o.total ?? 0), 0);
  const lastMonthRev = orders
    .filter(o => { const d = getDate(o.createdAt); return d >= startLastMonth && d < startThisMonth && PAID.includes(o.status); })
    .reduce((s, o) => s + (o.total ?? 0), 0);
  const totalRev = orders.filter(o => PAID.includes(o.status)).reduce((s, o) => s + (o.total ?? 0), 0);

  const growthPct = lastMonthRev > 0 ? ((thisMonthRev - lastMonthRev) / lastMonthRev * 100) : null;
  const growthUp = growthPct !== null && growthPct >= 0;

  const pendingTransfers = orders.filter(o => o.paymentMethod === 'bank_transfer' && o.status === 'pending_payment').length;
  const hasNotifications = orders.some(o => o.status === 'pending_payment');
  const deliveredCount = orders.filter(o => o.status === 'delivered').length;
  const conversionRate = orders.length > 0 ? ((deliveredCount / orders.length) * 100).toFixed(1) : '0.0';

  const recentOrders = orders.slice(0, 5);
  const firstName = profile?.displayName?.split(' ')[0] ?? 'there';

  function storeUrl(s: Store): string {
    if (s.customDomain) return `https://${s.customDomain}`;
    if (s.subdomain) return `https://${s.subdomain}.kuxtoma.com`;
    return `https://kuxtoma.com/${s.slug}`;
  }

  async function handleShare() {
    if (!store || sharing) return;
    setSharing(true);
    try {
      await Share.share({ message: `Shop at ${store.name}: ${storeUrl(store)}` });
    } finally {
      setSharing(false);
    }
  }

  if (loading) return <Spinner />;

  const chips = [
    { label: 'Orders',     value: String(orders.length),    icon: 'receipt-outline' as const },
    { label: store?.storeType === 'restaurant' ? 'Menu Items' : 'Products', value: String(products.length),  icon: 'cube-outline' as const },
    { label: 'Pending',    value: String(orders.filter(o => o.status === 'pending_payment').length), icon: 'time-outline' as const },
    { label: 'Conversion', value: `${conversionRate}%`,     icon: 'trending-up-outline' as const },
  ];

  const firstAction = store?.storeType === 'fashion'
    ? { label: 'Add Style',   icon: 'add' as const, onPress: () => router.push('/(vendor)/fashion/styles') }
    : store?.storeType === 'salon'
    ? { label: 'Add Service', icon: 'add' as const, onPress: () => router.push('/(vendor)/salon/services') }
    : store?.storeType === 'restaurant'
    ? { label: 'Add Menu Item', icon: 'add' as const, onPress: () => router.push('/(vendor)/product/new') }
    : { label: 'New Product', icon: 'add' as const, onPress: () => router.push('/(vendor)/product/new') };

  const quickActions = [
    firstAction,
    { label: 'View Orders', icon: 'reader-outline' as const, onPress: () => router.push('/(vendor)/(tabs)/orders') },
    { label: 'Share Store', icon: 'link-outline' as const,   onPress: handleShare },
    { label: 'Upgrade Plan', icon: 'star-outline' as const,  onPress: () => router.push('/(vendor)/plan') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            tintColor="#fff"
          />
        }
      >
        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>

            {/* Greeting row */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#8E8E93', fontSize: 14, fontWeight: '400' }}>
                  {greeting()},
                </Text>
                <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.5, marginTop: 2 }}>
                  {firstName}!
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 5 }}>
                  <Text style={{ color: '#8E8E93', fontSize: 13 }}>{store?.name ?? 'Your Store'}</Text>
                  {store?.status === 'approved' && (
                    <Ionicons name="checkmark-circle" size={14} color="#6B6CF4" />
                  )}
                </View>
                <Text style={{ color: '#555560', fontSize: 11, marginTop: 2 }}>
                  {orders.length > 0
                    ? `${orders.length} orders · ${(store?.plan ?? 'starter').charAt(0).toUpperCase() + (store?.plan ?? 'starter').slice(1)} plan`
                    : store?.storeType === 'restaurant' ? 'Add your menu to start receiving orders' : 'Start adding products to receive orders'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <TouchableOpacity
                  onPress={() => router.push('/(vendor)/notifications')}
                  style={{
                    width: 36, height: 36, borderRadius: 18,
                    backgroundColor: 'rgba(255,255,255,0.1)',
                    alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <Ionicons name="notifications-outline" size={18} color="#fff" />
                  {hasNotifications && (
                    <View style={{
                      position: 'absolute', top: 5, right: 5,
                      width: 9, height: 9, borderRadius: 4.5,
                      backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#14142A',
                    }} />
                  )}
                </TouchableOpacity>
                <View style={{
                  width: 46, height: 46, borderRadius: 23,
                  backgroundColor: '#6B6CF4',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>
                    {getInitials(profile?.displayName ?? firstName)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Revenue card */}
            <View style={{ backgroundColor: '#14142A', borderRadius: 20, padding: 20, marginTop: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ color: '#fff', fontWeight: '600', fontSize: 15 }}>This Month</Text>
                  <Ionicons name="chevron-down" size={13} color="#8E8E93" />
                </View>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#6B6CF4', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="trending-up" size={17} color="#fff" />
                </View>
              </View>

              <Text style={{ color: '#8E8E93', fontSize: 11, marginBottom: 4 }}>Total Revenue</Text>
              <Text style={{ color: '#fff', fontSize: 36, fontWeight: '800', letterSpacing: -1, marginBottom: 14 }}>
                {formatCurrency(thisMonthRev || totalRev)}
              </Text>

              {growthPct !== null && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <View style={{
                    backgroundColor: growthUp ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                    flexDirection: 'row', alignItems: 'center', gap: 3,
                    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
                  }}>
                    <Ionicons name={growthUp ? 'arrow-up' : 'arrow-down'} size={10} color={growthUp ? '#10B981' : '#EF4444'} />
                    <Text style={{ color: growthUp ? '#10B981' : '#EF4444', fontSize: 11, fontWeight: '700' }}>
                      {Math.abs(growthPct).toFixed(1)}%
                    </Text>
                  </View>
                  <Text style={{ color: '#8E8E93', fontSize: 11 }}>vs last month</Text>
                </View>
              )}

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#6B6CF4' }} />
                <Text style={{ color: '#8E8E93', fontSize: 11 }}>
                  {growthUp ? 'Revenue is growing steadily' : orders.length === 0 ? 'Add products to start selling' : 'Keep driving sales this month'}
                </Text>
              </View>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          backgroundColor: '#F2F2F7',
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          marginTop: 20,
          paddingHorizontal: 16,
          paddingTop: 20,
          paddingBottom: 110,
          gap: 20,
        }}>

          {/* Stat chips — centered, neutral, brand-consistent */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {chips.map(chip => (
              <View key={chip.label} style={{ flex: 1, backgroundColor: '#fff', borderRadius: 16, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center' }}>
                <View style={{
                  width: 36, height: 36, borderRadius: 10,
                  backgroundColor: '#F2F2F7',
                  alignItems: 'center', justifyContent: 'center',
                  marginBottom: 10,
                }}>
                  <Ionicons name={chip.icon} size={17} color="#0D0D0D" />
                </View>
                <Text style={{ color: '#0D0D0D', fontSize: 18, fontWeight: '700', textAlign: 'center' }}>{chip.value}</Text>
                <Text style={{ color: '#8E8E93', fontSize: 10, marginTop: 3, textAlign: 'center' }}>{chip.label}</Text>
              </View>
            ))}
          </View>

          {/* Bank transfer — solid purple (single brand accent) */}
          {pendingTransfers > 0 && (
            <TouchableOpacity
              onPress={() => router.push('/(vendor)/(tabs)/orders')}
              style={{ backgroundColor: '#6B6CF4', borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center' }}
            >
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                <Ionicons name="card-outline" size={20} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>
                  {pendingTransfers} Bank Transfer{pendingTransfers > 1 ? 's' : ''} Need Verification
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 3 }}>
                  Review and verify these payments to avoid delays.
                </Text>
              </View>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginLeft: 10 }}>
                <Ionicons name="chevron-forward" size={14} color="#6B6CF4" />
              </View>
            </TouchableOpacity>
          )}

          {/* Quick Actions — all same dark color */}
          <View>
            <Text style={{ color: '#0D0D0D', fontSize: 17, fontWeight: '700', marginBottom: 12 }}>
              Quick Actions
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {quickActions.map((action, i) => (
                <TouchableOpacity
                  key={action.label}
                  onPress={action.onPress}
                  style={{
                    flex: 1, backgroundColor: '#fff', borderRadius: 16,
                    paddingVertical: 16, alignItems: 'center',
                    borderWidth: 1, borderColor: '#EBEBEB',
                  }}
                >
                  <View style={{
                    width: 44, height: 44, borderRadius: 13,
                    backgroundColor: '#0D0D0D',
                    alignItems: 'center', justifyContent: 'center',
                    marginBottom: 8,
                  }}>
                    <Ionicons name={action.icon} size={21} color="#fff" />
                  </View>
                  <Text style={{ color: '#0D0D0D', fontSize: 10, fontWeight: '700', textAlign: 'center' }}>
                    {action.label}
                  </Text>
                  {i === 0 && (
                    <View style={{ width: 20, height: 2.5, backgroundColor: '#6B6CF4', borderRadius: 2, marginTop: 5 }} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* No store */}
          {!store && (
            <TouchableOpacity
              onPress={() => router.push('/(vendor)/settings/profile')}
              style={{ backgroundColor: '#fff', borderRadius: 20, padding: 20 }}
            >
              <Text style={{ color: '#0D0D0D', fontSize: 16, fontWeight: '700', marginBottom: 4 }}>Set up your store</Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, marginBottom: 16 }}>
                Add your store details to start selling.
              </Text>
              <View style={{ backgroundColor: '#0D0D0D', borderRadius: 12, paddingVertical: 12, alignItems: 'center' }}>
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 1 }}>COMPLETE SETUP</Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Recent Orders */}
          {recentOrders.length > 0 && (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={{ color: '#0D0D0D', fontSize: 17, fontWeight: '700' }}>Recent Orders</Text>
                <TouchableOpacity
                  onPress={() => router.push('/(vendor)/(tabs)/orders')}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}
                >
                  <Text style={{ color: '#6B6CF4', fontSize: 13, fontWeight: '600' }}>View all</Text>
                  <Ionicons name="chevron-forward" size={13} color="#6B6CF4" />
                </TouchableOpacity>
              </View>

              <View style={{ backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden' }}>
                {recentOrders.map((order, i) => {
                  const cfg = STATUS_CFG[order.status] ?? STATUS_CFG.paid;
                  const name = order.customerName || order.customerEmail || '?';
                  return (
                    <TouchableOpacity
                      key={order.id}
                      onPress={() => router.push(`/(vendor)/order/${order.id}?storeId=${store?.id}`)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        borderBottomWidth: i < recentOrders.length - 1 ? 1 : 0,
                        borderBottomColor: '#F2F2F7',
                      }}
                    >
                      {/* Status bar */}
                      <View style={{ width: 4, alignSelf: 'stretch', backgroundColor: cfg.bar }} />

                      {/* Avatar — neutral dark */}
                      <View style={{
                        width: 40, height: 40, borderRadius: 10,
                        backgroundColor: '#F2F2F7',
                        alignItems: 'center', justifyContent: 'center',
                        marginHorizontal: 12, marginVertical: 14,
                      }}>
                        <Ionicons name="person-outline" size={18} color="#0D0D0D" />
                      </View>

                      {/* Name + status text */}
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
                          {name}
                        </Text>
                        <Text style={{ color: cfg.bar, fontSize: 11, fontWeight: '600', marginTop: 2 }}>
                          {cfg.label}
                        </Text>
                      </View>

                      {/* Amount + time */}
                      <View style={{ alignItems: 'flex-end', marginRight: 4 }}>
                        <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '700' }}>
                          {formatCurrency(order.total)}
                        </Text>
                        <Text style={{ color: '#8E8E93', fontSize: 10, marginTop: 3 }}>
                          {relativeTime(order.createdAt)}
                        </Text>
                      </View>
                      <View style={{ marginRight: 12, marginLeft: 4 }}>
                        <Ionicons name="chevron-forward" size={13} color="#C7C7CC" />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Upgrade banner */}
          <TouchableOpacity
            onPress={() => router.push('/(vendor)/plan')}
            style={{ backgroundColor: '#0D0D0D', borderRadius: 20, padding: 20, flexDirection: 'row', alignItems: 'center' }}
          >
            <View style={{
              width: 50, height: 50, borderRadius: 25,
              backgroundColor: '#6B6CF4',
              alignItems: 'center', justifyContent: 'center',
              marginRight: 14,
            }}>
              <Ionicons name="trending-up" size={22} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700', marginBottom: 4 }}>
                Grow your business with Kuxtoma
              </Text>
              <Text style={{ color: '#8E8E93', fontSize: 11, lineHeight: 16 }}>
                Upgrade to Pro and unlock advanced analytics, custom domain, and more.
              </Text>
            </View>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginLeft: 12 }}>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </View>
          </TouchableOpacity>

        </View>
      </ScrollView>
    </View>
  );
}
