import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore } from '../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import type { Order } from '@kuxtoma/core';
import { Spinner } from '../../components/ui';

function relativeTime(ts: any): string {
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  const now = new Date();
  const diffMins = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
  const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  return `Today, ${timeStr}`;
}

export default function NotificationsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [storeId, setStoreId] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    if (!user) return;
    const s = await getStoreByVendorId(user.uid);
    if (!s) { setLoading(false); setRefreshing(false); return; }
    setStoreId(s.id);
    setOrders(await getOrdersForStore(s.id));
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  if (loading) return <Spinner />;

  const pending = orders.filter(o => o.status === 'pending_payment');

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#fff" />}
      >
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Notifications</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>
                  {pending.length > 0 ? `${pending.length} need your attention` : 'You’re all caught up'}
                </Text>
              </View>
            </View>
          </View>
        </SafeAreaView>

        <View style={{ flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 20, paddingHorizontal: 16, paddingBottom: 40 }}>
          {pending.length === 0 ? (
            <View style={{ alignItems: 'center', paddingTop: 60 }}>
              <Text style={{ color: '#8E8E93', fontSize: 13 }}>No pending notifications.</Text>
            </View>
          ) : (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
              {pending.map((order, i) => (
                <TouchableOpacity
                  key={order.id}
                  onPress={() => router.push(`/(vendor)/order/${order.id}?storeId=${storeId}`)}
                  style={{
                    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14,
                    borderBottomWidth: i < pending.length - 1 ? 1 : 0, borderBottomColor: '#F2F2F7',
                  }}
                >
                  <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                    <Ionicons name={order.paymentMethod === 'bank_transfer' ? 'card-outline' : 'time-outline'} size={18} color="#0D0D0D" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#0D0D0D' }} numberOfLines={1}>
                      {order.paymentMethod === 'bank_transfer'
                        ? `Bank transfer from ${order.customerName} needs verification`
                        : `Payment pending from ${order.customerName}`}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#AAAAAA', marginTop: 2 }}>
                      {formatCurrency(order.total)} · {relativeTime(order.createdAt)}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
