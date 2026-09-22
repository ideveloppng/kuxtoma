import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getAnalytics, getOrdersForStore } from '../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import { Card, Spinner, SectionHeader } from '../../components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';

const PERIODS = [
  { key: 7, label: '7D' },
  { key: 30, label: '30D' },
  { key: 90, label: '90D' },
];

export default function AnalyticsScreen() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [days, setDays] = useState(30);
  const [analyticsData, setAnalyticsData] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!user) return;
      setLoading(true);
      const s = storeId || (await getStoreByVendorId(user.uid))?.id;
      if (!s) { setLoading(false); return; }
      setStoreId(s);
      const [data, o] = await Promise.all([
        getAnalytics(s, days),
        getOrdersForStore(s),
      ]);
      setAnalyticsData(data);
      setOrders(o);
      setLoading(false);
    }
    load();
  }, [user, days]);

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const periodOrders = orders.filter(o => {
    const d = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
    return d >= cutoff && ['paid', 'processing', 'ready', 'shipped', 'delivered'].includes(o.status);
  });

  const revenue = periodOrders.reduce((s: number, o: any) => s + (o.total ?? 0), 0);
  const orderCount = periodOrders.length;
  const avgOrder = orderCount ? revenue / orderCount : 0;

  // Build simple bar data from daily analytics or fallback to order grouping
  const barData = analyticsData.length > 0
    ? analyticsData.slice(-14)
    : [];

  const maxRevenue = Math.max(...barData.map((d: any) => d.revenue ?? 0), 1);

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        {/* Period selector */}
        <View className="flex-row gap-2">
          {PERIODS.map(p => (
            <TouchableOpacity
              key={p.key}
              onPress={() => setDays(p.key)}
              className={`px-4 py-2 border ${days === p.key ? 'bg-[#0A0A0A] border-[#0A0A0A]' : 'border-[#E5E5E5] bg-white'}`}
            >
              <Text className={`text-[10px] font-bold uppercase tracking-widest ${days === p.key ? 'text-white' : 'text-[#737373]'}`}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* KPIs */}
        <View className="flex-row gap-3">
          <Card className="flex-1 p-4">
            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Revenue</Text>
            <Text className="text-lg font-bold text-[#0A0A0A] mt-1">{formatCurrency(revenue)}</Text>
          </Card>
          <Card className="flex-1 p-4">
            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Orders</Text>
            <Text className="text-lg font-bold text-[#0A0A0A] mt-1">{orderCount}</Text>
          </Card>
        </View>
        <Card className="p-4">
          <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Avg. Order Value</Text>
          <Text className="text-lg font-bold text-[#0A0A0A] mt-1">{formatCurrency(avgOrder)}</Text>
        </Card>

        {/* Bar chart */}
        {barData.length > 0 && (
          <Card className="p-4">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-4">
              Daily Revenue
            </Text>
            <View className="flex-row items-end gap-1 h-24">
              {barData.map((d: any, i: number) => {
                const h = Math.max(((d.revenue ?? 0) / maxRevenue) * 88, 2);
                return (
                  <View key={i} className="flex-1 items-center">
                    <View
                      style={{ height: h, backgroundColor: '#0A0A0A' }}
                      className="w-full"
                    />
                  </View>
                );
              })}
            </View>
            <View className="flex-row items-center justify-between mt-2">
              <Text className="text-[9px] text-[#AAAAAA]">{barData[0]?.date?.slice(5)}</Text>
              <Text className="text-[9px] text-[#AAAAAA]">{barData[barData.length - 1]?.date?.slice(5)}</Text>
            </View>
          </Card>
        )}

        {/* Summary */}
        <SectionHeader title={`Last ${days} Days`} />
        <Card>
          {[
            { label: 'Total Revenue', value: formatCurrency(revenue) },
            { label: 'Total Orders', value: String(orderCount) },
            { label: 'Average Order', value: formatCurrency(avgOrder) },
            { label: 'Pending Payments', value: String(orders.filter((o: any) => o.status === 'pending_payment').length) },
            { label: 'Cancelled', value: String(orders.filter((o: any) => o.status === 'cancelled').length) },
          ].map((row, i, arr) => (
            <View key={row.label} className={`flex-row items-center justify-between px-4 py-3 ${i < arr.length - 1 ? 'border-b border-[#F0F0F0]' : ''}`}>
              <Text className="text-sm text-[#737373]">{row.label}</Text>
              <Text className="text-sm font-bold text-[#0A0A0A]">{row.value}</Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
