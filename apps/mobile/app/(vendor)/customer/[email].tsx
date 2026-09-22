import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Linking, RefreshControl } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getOrdersForCustomerInStore } from '../../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import type { Order } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';

const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  pending_payment: { label: 'Pending',    color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  paid:            { label: 'Paid',       color: '#6B6CF4', bg: 'rgba(107,108,244,0.1)' },
  processing:      { label: 'Processing', color: '#6B6CF4', bg: 'rgba(107,108,244,0.1)' },
  shipped:         { label: 'Shipped',    color: '#3B82F6', bg: 'rgba(59,130,246,0.1)' },
  delivered:       { label: 'Delivered',  color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  cancelled:       { label: 'Cancelled',  color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
};

const AVATAR_COLORS = ['#6B6CF4', '#10B981', '#F59E0B', '#EF4444', '#3B82F6', '#8B5CF6'];
function avatarColor(str: string) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getInitials(name: string) {
  return name.split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || '?';
}

function relativeTime(ts: any): string {
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function CustomerDetailScreen() {
  const { email, storeId: paramStoreId } = useLocalSearchParams<{ email: string; storeId: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [storeId, setStoreId] = useState(paramStoreId ?? '');

  async function load(sid?: string) {
    if (!user) return;
    let resolvedSid = sid ?? storeId;
    if (!resolvedSid) {
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      resolvedSid = s.id;
      setStoreId(resolvedSid);
    }
    const decodedEmail = decodeURIComponent(email ?? '');
    const o = await getOrdersForCustomerInStore(resolvedSid, decodedEmail);
    setOrders(o);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  if (loading) return <Spinner />;

  const decodedEmail = decodeURIComponent(email ?? '');
  const customerName  = orders[0]?.customerName || decodedEmail.split('@')[0];
  const phone         = orders[0]?.shippingAddress?.phone;
  const address       = orders[0]?.shippingAddress
    ? [orders[0].shippingAddress.address, orders[0].shippingAddress.city, orders[0].shippingAddress.state]
        .filter(Boolean).join(', ')
    : null;

  const PAID_STATUSES = ['paid', 'processing', 'ready', 'shipped', 'delivered'];
  const totalSpend    = orders.filter(o => PAID_STATUSES.includes(o.status)).reduce((s, o) => s + (o.total ?? 0), 0);
  const completedCount = orders.filter(o => o.status === 'delivered').length;
  const firstOrder    = orders[orders.length - 1];
  const lastOrder     = orders[0];
  const color         = avatarColor(decodedEmail);

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#fff" />
        }
      >
        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>

            {/* Back row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Customer</Text>
            </View>

            {/* Profile card in header */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              {/* Avatar */}
              <View style={{
                width: 64, height: 64, borderRadius: 32,
                backgroundColor: color,
                alignItems: 'center', justifyContent: 'center',
              }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>
                  {getInitials(customerName)}
                </Text>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.3 }}>
                  {customerName}
                </Text>
                <Text style={{ color: '#8E8E93', fontSize: 13, marginTop: 3 }} numberOfLines={1}>
                  {decodedEmail}
                </Text>
                {phone ? (
                  <TouchableOpacity onPress={() => Linking.openURL(`tel:${phone}`)} style={{ marginTop: 4 }}>
                    <Text style={{ color: '#6B6CF4', fontSize: 13, fontWeight: '600' }}>{phone}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* WhatsApp button */}
              {phone ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}`)}
                  style={{
                    width: 42, height: 42, borderRadius: 21,
                    backgroundColor: '#25D366',
                    alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <Ionicons name="logo-whatsapp" size={20} color="#fff" />
                </TouchableOpacity>
              ) : null}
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
          paddingBottom: 48,
          gap: 20,
        }}>

          {/* Stat chips */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[
              { label: 'Total Spend',   value: formatCurrency(totalSpend), icon: 'cash-outline' as const,           iconBg: '#EEF0FF', iconColor: '#6B6CF4' },
              { label: 'Orders',        value: String(orders.length),       icon: 'receipt-outline' as const,        iconBg: '#ECFDF5', iconColor: '#10B981' },
              { label: 'Completed',     value: String(completedCount),      icon: 'checkmark-circle-outline' as const, iconBg: '#FFF7ED', iconColor: '#F59E0B' },
            ].map(chip => (
              <View key={chip.label} style={{
                flex: 1, backgroundColor: '#fff', borderRadius: 16,
                paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center',
              }}>
                <View style={{
                  width: 34, height: 34, borderRadius: 10,
                  backgroundColor: chip.iconBg, alignItems: 'center', justifyContent: 'center', marginBottom: 8,
                }}>
                  <Ionicons name={chip.icon} size={16} color={chip.iconColor} />
                </View>
                <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700', textAlign: 'center' }}>
                  {chip.value}
                </Text>
                <Text style={{ color: '#8E8E93', fontSize: 10, marginTop: 3, textAlign: 'center' }}>
                  {chip.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Delivery address */}
          {address ? (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Delivery Address
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: '#F0FFF4', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="location-outline" size={18} color="#10B981" />
                </View>
                <Text style={{ flex: 1, color: '#0D0D0D', fontSize: 13, lineHeight: 20 }}>{address}</Text>
              </View>
            </View>
          ) : null}

          {/* Activity timeline */}
          {firstOrder ? (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Activity
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                  <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                    <Ionicons name="star-outline" size={16} color="#6B6CF4" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#8E8E93', fontSize: 11 }}>First Order</Text>
                    <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '600', marginTop: 1 }}>
                      {relativeTime(firstOrder.createdAt)}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                    <Ionicons name="time-outline" size={16} color="#10B981" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#8E8E93', fontSize: 11 }}>Last Order</Text>
                    <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '600', marginTop: 1 }}>
                      {relativeTime(lastOrder.createdAt)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {/* Order history */}
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
              Order History
            </Text>

            {orders.length === 0 ? (
              <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center' }}>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                  <Ionicons name="receipt-outline" size={22} color="#8E8E93" />
                </View>
                <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>No orders yet</Text>
                <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center' }}>
                  This customer hasn't placed any orders.
                </Text>
              </View>
            ) : (
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                {orders.map((order, i) => {
                  const cfg = STATUS_CFG[order.status] ?? STATUS_CFG.paid;
                  return (
                    <TouchableOpacity
                      key={order.id}
                      onPress={() => router.push(`/(vendor)/order/${order.id}?storeId=${storeId}`)}
                      style={{
                        flexDirection: 'row', alignItems: 'center',
                        borderBottomWidth: i < orders.length - 1 ? 1 : 0,
                        borderBottomColor: '#F2F2F7',
                      }}
                    >
                      {/* Colored left bar */}
                      <View style={{ width: 4, alignSelf: 'stretch', backgroundColor: cfg.color }} />

                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>
                            {formatCurrency(order.total)}
                          </Text>
                          <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 2 }}>
                            {relativeTime(order.createdAt)} · {order.items?.length ?? 0} item{(order.items?.length ?? 0) !== 1 ? 's' : ''}
                          </Text>
                        </View>

                        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: cfg.bg, marginRight: 8 }}>
                          <Text style={{ color: cfg.color, fontSize: 11, fontWeight: '700' }}>{cfg.label}</Text>
                        </View>

                        <Ionicons name="chevron-forward" size={13} color="#C7C7CC" />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

        </View>
      </ScrollView>
    </View>
  );
}
