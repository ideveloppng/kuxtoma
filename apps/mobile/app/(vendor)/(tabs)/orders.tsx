import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getOrdersForStore } from '../../../lib/firestore';
import { formatCurrency, formatDate } from '@kuxtoma/core';
import type { Store, Order, OrderStatus } from '@kuxtoma/core';
import { Badge, Spinner, EmptyState, Card } from '../../../components/ui';
import { orderStatusBadge } from '../../../components/ui/Badge';

const STATUSES: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending_payment', label: 'Pending' },
  { key: 'paid', label: 'Paid' },
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
];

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

  if (loading) return <Spinner />;

  return (
    <View className="flex-1 bg-[#F5F5F5]">
      {/* Status filters */}
      <View className="bg-white border-b border-[#E5E5E5]">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10, gap: 6 }}>
          {STATUSES.map(s => (
            <TouchableOpacity
              key={s.key}
              onPress={() => setFilter(s.key)}
              className={`px-3 py-1.5 ${filter === s.key ? 'bg-[#0A0A0A]' : 'bg-[#F5F5F5]'}`}
            >
              <Text className={`text-[10px] font-bold uppercase tracking-widest ${filter === s.key ? 'text-white' : 'text-[#737373]'}`}>
                {s.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={o => o.id}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
        refreshing={refreshing}
        onRefresh={() => { setRefreshing(true); load(); }}
        ListEmptyComponent={<EmptyState title="No orders" description="Orders will appear here when customers purchase from your store." />}
        renderItem={({ item: order }) => (
          <TouchableOpacity
            onPress={() => router.push(`/(vendor)/order/${order.id}?storeId=${store?.id}`)}
            activeOpacity={0.8}
          >
            <Card>
              <View className="p-4">
                <View className="flex-row items-start justify-between mb-2">
                  <View className="flex-1 mr-3">
                    <Text className="text-sm font-bold text-[#0A0A0A]" numberOfLines={1}>
                      {order.customerName || order.customerEmail}
                    </Text>
                    <Text className="text-[11px] text-[#737373] mt-0.5">{formatDate(order.createdAt as any)}</Text>
                  </View>
                  <Text className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(order.total)}</Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <Badge variant={orderStatusBadge(order.status)}>
                    {order.status.replace('_', ' ')}
                  </Badge>
                  <Text className="text-[10px] text-[#AAAAAA]">
                    {order.items?.length ?? 0} item{(order.items?.length ?? 0) !== 1 ? 's' : ''} · {order.paymentMethod?.replace('_', ' ')}
                  </Text>
                </View>
              </View>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}
