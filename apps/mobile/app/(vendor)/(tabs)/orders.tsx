import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore } from '../../../lib/firestore';
import { formatCurrency, restaurantStatusLabel, formatScheduledTime } from '@kuxtoma/core';
import type { Store, Order } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';

const STATUSES = [
  { key: 'all',             label: 'All' },
  { key: 'pending_payment', label: 'Pending' },
  { key: 'paid',            label: 'Paid' },
  { key: 'processing',      label: 'Processing' },
  { key: 'ready',           label: 'Ready' },
  { key: 'shipped',         label: 'Shipped' },
  { key: 'delivered',       label: 'Delivered' },
  { key: 'cancelled',       label: 'Cancelled' },
];

const STATUS_CFG: Record<string, { label: string; bar: string }> = {
  pending_payment: { label: 'Pending',    bar: '#F59E0B' },
  paid:            { label: 'Paid',       bar: '#6B6CF4' },
  processing:      { label: 'Processing', bar: '#6B6CF4' },
  ready:           { label: 'Ready',      bar: '#10B981' },
  shipped:         { label: 'Shipped',    bar: '#6B6CF4' },
  delivered:       { label: 'Delivered',  bar: '#10B981' },
  cancelled:       { label: 'Cancelled',  bar: '#EF4444' },
};

function relativeTime(ts: any): string {
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  const now = new Date();
  const diffMins = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const dDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (dDay.getTime() === today.getTime()) return `Today, ${timeStr}`;
  if (dDay.getTime() === yesterday.getTime()) return `Yesterday, ${timeStr}`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function OrdersScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    if (!user) return;
    const s = await getStoreByVendorId(user.uid);
    if (!s) { setLoading(false); return; }
    setStore(s);
    const o = await getOrdersForStore(s.id);
    setOrders(o);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter);

  const PAID_S = ['paid', 'processing', 'ready', 'shipped', 'delivered'];
  const pendingCount   = orders.filter(o => o.status === 'pending_payment').length;
  const deliveredCount = orders.filter(o => o.status === 'delivered').length;
  const paidCount      = orders.filter(o => PAID_S.includes(o.status)).length;
  const countFor = (key: string) =>
    key === 'all' ? orders.length : orders.filter(o => o.status === key).length;

  const chips = [
    { label: 'Total Orders', value: String(orders.length),  icon: 'receipt-outline'          as const },
    { label: 'Pending',      value: String(pendingCount),   icon: 'time-outline'             as const },
    { label: 'Delivered',    value: String(deliveredCount), icon: 'checkmark-circle-outline' as const },
    { label: 'Paid',         value: String(paidCount),      icon: 'card-outline'             as const },
  ];

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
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
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>

            {/* Title row */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
              <View>
                <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>Orders</Text>
                <Text style={{ color: '#8E8E93', fontSize: 13, marginTop: 3 }}>
                  Track and manage all your orders
                </Text>
              </View>
              <TouchableOpacity style={{
                width: 40, height: 40, borderRadius: 20,
                backgroundColor: '#1C1C1E',
                alignItems: 'center', justifyContent: 'center',
                marginTop: 4,
              }}>
                <Ionicons name="search-outline" size={18} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Stat chips inside dark header */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {chips.map(chip => (
                <View key={chip.label} style={{
                  flex: 1,
                  backgroundColor: '#1C1C1E',
                  borderRadius: 16,
                  paddingVertical: 14,
                  paddingHorizontal: 6,
                  alignItems: 'center',
                }}>
                  <View style={{
                    width: 34, height: 34, borderRadius: 10,
                    backgroundColor: '#2C2C2E',
                    alignItems: 'center', justifyContent: 'center',
                    marginBottom: 8,
                  }}>
                    <Ionicons name={chip.icon} size={16} color="#fff" />
                  </View>
                  <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700', textAlign: 'center' }}>
                    {chip.value}
                  </Text>
                  <Text style={{ color: '#8E8E93', fontSize: 9, marginTop: 3, textAlign: 'center' }}>
                    {chip.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1,
          backgroundColor: '#F2F2F7',
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingTop: 20,
          paddingHorizontal: 16,
          paddingBottom: 110,
        }}>

          {/* Filter pills */}
          <View style={{ height: 40, marginBottom: 16 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {STATUSES
              // 'Ready' only exists in the restaurant flow
              .filter(s => s.key !== 'ready' || store?.storeType === 'restaurant')
              .map(s => {
              const isFoodStore = store?.storeType === 'restaurant';
              const label = isFoodStore && s.key !== 'all' ? restaurantStatusLabel(s.key as any) : s.label;
              const count = countFor(s.key);
              const active = filter === s.key;
              return (
                <TouchableOpacity
                  key={s.key}
                  onPress={() => setFilter(s.key)}
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: 5,
                    paddingHorizontal: 14, paddingVertical: 8,
                    backgroundColor: active ? '#0D0D0D' : '#fff',
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: active ? '#0D0D0D' : '#E5E5E5',
                  }}
                >
                  <Text style={{ color: active ? '#fff' : '#737373', fontSize: 12, fontWeight: '600' }}>
                    {label}
                  </Text>
                  {count > 0 && (
                    <View style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.18)' : '#F2F2F7',
                      borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1,
                    }}>
                      <Text style={{ color: active ? '#fff' : '#8E8E93', fontSize: 10, fontWeight: '700' }}>
                        {count}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          </View>

          {/* Orders list */}
          {filtered.length === 0 ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 36, alignItems: 'center', marginBottom: 16 }}>
              <View style={{
                width: 56, height: 56, borderRadius: 28,
                backgroundColor: '#F2F2F7',
                alignItems: 'center', justifyContent: 'center',
                marginBottom: 14,
              }}>
                <Ionicons name="receipt-outline" size={24} color="#8E8E93" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>
                No orders yet
              </Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center', lineHeight: 20 }}>
                {filter === 'all'
                  ? 'Orders from your store will appear here.'
                  : `No ${STATUS_CFG[filter]?.label.toLowerCase() ?? filter} orders found.`}
              </Text>
            </View>
          ) : (
            <View>
              {/* Section header */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={{ color: '#0D0D0D', fontSize: 17, fontWeight: '700' }}>
                  {filter === 'all' ? 'Recent Orders' : `${STATUS_CFG[filter]?.label ?? filter} Orders`}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Text style={{ color: '#8E8E93', fontSize: 12 }}>Newest first</Text>
                  <Ionicons name="chevron-down" size={12} color="#8E8E93" />
                </View>
              </View>

              {/* Grouped white card — same as dashboard Recent Orders */}
              <View style={{ backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden' }}>
                {filtered.map((order, i) => {
                  const cfg = STATUS_CFG[order.status] ?? STATUS_CFG.paid;
                  const name = order.customerName || order.customerEmail || '?';
                  return (
                    <TouchableOpacity
                      key={order.id}
                      onPress={() => router.push(`/(vendor)/order/${order.id}?storeId=${store?.id}`)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        borderBottomWidth: i < filtered.length - 1 ? 1 : 0,
                        borderBottomColor: '#F2F2F7',
                      }}
                    >
                      {/* 4px status bar */}
                      <View style={{ width: 4, alignSelf: 'stretch', backgroundColor: cfg.bar }} />

                      {/* Avatar */}
                      <View style={{
                        width: 40, height: 40, borderRadius: 10,
                        backgroundColor: '#F2F2F7',
                        alignItems: 'center', justifyContent: 'center',
                        marginHorizontal: 12, marginVertical: 14,
                      }}>
                        <Ionicons name="person-outline" size={18} color="#0D0D0D" />
                      </View>

                      {/* Name + status */}
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
                          {name}
                        </Text>
                        <Text style={{ color: cfg.bar, fontSize: 11, fontWeight: '600', marginTop: 2 }}>
                          {order.fulfillmentType ? restaurantStatusLabel(order.status, order.fulfillmentType) : cfg.label}
                          {order.fulfillmentType ? ` · ${order.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'}` : ''}
                        </Text>
                        {order.scheduledFor ? (
                          <Text style={{ color: '#D97706', fontSize: 10, fontWeight: '700', marginTop: 2 }}>
                            Scheduled · {formatScheduledTime((order.scheduledFor as any).toDate())}
                          </Text>
                        ) : null}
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

        </View>
      </ScrollView>
    </View>
  );
}
