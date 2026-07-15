import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getOrdersForCustomerInStore } from '../../../lib/firestore';
import { formatCurrency, formatDate } from '@kuxtoma/core';
import type { Order } from '@kuxtoma/core';
import { Badge, Card, Spinner, SectionHeader } from '../../../components/ui';
import { orderStatusBadge } from '../../../components/ui/Badge';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function CustomerDetailScreen() {
  const { email, storeId: paramStoreId } = useLocalSearchParams<{ email: string; storeId: string }>();
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      if (!user) return;
      let sid = paramStoreId;
      if (!sid) {
        const s = await getStoreByVendorId(user.uid);
        if (!s) { setLoading(false); return; }
        sid = s.id;
      }
      const decodedEmail = decodeURIComponent(email ?? '');
      const o = await getOrdersForCustomerInStore(sid, decodedEmail);
      setOrders(o);
      setLoading(false);
    }
    init();
  }, [user]);

  if (loading) return <Spinner />;

  const decodedEmail = decodeURIComponent(email ?? '');
  const totalSpend = orders
    .filter(o => ['paid', 'processing', 'shipped', 'delivered'].includes(o.status))
    .reduce((s, o) => s + (o.total ?? 0), 0);
  const customerName = orders[0]?.customerName ?? decodedEmail;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        {/* Profile */}
        <Card className="p-4">
          <View className="w-12 h-12 bg-[#F0F0F0] items-center justify-center mb-3">
            <Text className="text-xl font-bold text-[#737373]">
              {(customerName)[0]?.toUpperCase() ?? '?'}
            </Text>
          </View>
          <Text className="text-lg font-bold text-[#0A0A0A]">{customerName}</Text>
          <Text className="text-sm text-[#737373] mt-0.5">{decodedEmail}</Text>
          {orders[0]?.shippingAddress?.phone && (
            <TouchableOpacity
              onPress={() => Linking.openURL(`tel:${orders[0].shippingAddress!.phone}`)}
              className="mt-2"
            >
              <Text className="text-sm text-[#6B6CF4]">{orders[0].shippingAddress!.phone}</Text>
            </TouchableOpacity>
          )}
        </Card>

        {/* Stats */}
        <View className="flex-row gap-3">
          <Card className="flex-1 p-4">
            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Total Spend</Text>
            <Text className="text-lg font-bold text-[#0A0A0A] mt-1">{formatCurrency(totalSpend)}</Text>
          </Card>
          <Card className="flex-1 p-4">
            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Orders</Text>
            <Text className="text-lg font-bold text-[#0A0A0A] mt-1">{orders.length}</Text>
          </Card>
        </View>

        {/* Order history */}
        <SectionHeader title="Order History" />
        {orders.length === 0 ? (
          <Text className="text-sm text-[#737373] text-center py-4">No orders yet</Text>
        ) : (
          <Card>
            {orders.map((order, i) => (
              <View
                key={order.id}
                className={`flex-row items-center justify-between p-4 ${i < orders.length - 1 ? 'border-b border-[#F0F0F0]' : ''}`}
              >
                <View className="flex-1 mr-3">
                  <Text className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(order.total)}</Text>
                  <Text className="text-[11px] text-[#737373] mt-0.5">{formatDate(order.createdAt as any)}</Text>
                </View>
                <Badge variant={orderStatusBadge(order.status)}>
                  {order.status.replace('_', ' ')}
                </Badge>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
