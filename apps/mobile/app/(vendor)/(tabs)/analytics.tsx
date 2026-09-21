import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getAnalytics, getOrdersForStore } from '../../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';

const PERIODS = [
  { key: 7,  label: '7D' },
  { key: 30, label: '30D' },
  { key: 90, label: '90D' },
];

const COMPLETED = new Set(['paid', 'processing', 'ready', 'shipped', 'delivered']);

// storeViews is a plain number on each analytics doc
function sumStoreViews(days: any[]): number {
  return days.reduce((acc, d) => acc + (Number(d.storeViews) || 0), 0);
}

// productViews / cartAdds are maps: { [productId]: { name: string; count: number } }
function sumMap(days: any[], key: 'productViews' | 'cartAdds'): number {
  return days.reduce((acc, d) => {
    const map = d[key];
    if (!map || typeof map !== 'object') return acc;
    return acc + Object.values(map as Record<string, { count: number }>)
      .reduce((s, v) => s + (Number(v?.count) || 0), 0);
  }, 0);
}

// Ensure every date in the range has an entry (fill gaps with zeros)
function fillDates(days: any[], range: number): any[] {
  const byDate = Object.fromEntries(days.map(d => [d.date, d]));
  const result: any[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    const key = dt.toISOString().split('T')[0];
    result.push(byDate[key] ?? { date: key, storeViews: 0, productViews: {}, cartAdds: {} });
  }
  return result;
}

// Aggregate per-product stats from analytics maps + order items
function aggregateProducts(analyticsData: any[], orders: any[]) {
  const views: Record<string, { name: string; count: number }> = {};
  const carts: Record<string, { name: string; count: number }> = {};
  const sold:  Record<string, number> = {};

  for (const day of analyticsData) {
    for (const [id, v] of Object.entries(day.productViews ?? {})) {
      const val = v as { name: string; count: number };
      views[id] = { name: val.name, count: (views[id]?.count ?? 0) + (Number(val.count) || 0) };
    }
    for (const [id, v] of Object.entries(day.cartAdds ?? {})) {
      const val = v as { name: string; count: number };
      carts[id] = { name: val.name, count: (carts[id]?.count ?? 0) + (Number(val.count) || 0) };
    }
  }

  for (const order of orders) {
    if (!COMPLETED.has(order.status)) continue;
    for (const item of order.items ?? []) {
      if (!item.productId) continue;
      sold[item.productId] = (sold[item.productId] ?? 0) + (item.quantity ?? 1);
    }
  }

  const ids = Array.from(new Set([...Object.keys(views), ...Object.keys(carts)]));
  return ids
    .map(id => ({
      id,
      name: views[id]?.name ?? carts[id]?.name ?? 'Unknown',
      views:     views[id]?.count ?? 0,
      cartAdds:  carts[id]?.count ?? 0,
      unitsSold: sold[id] ?? 0,
      conversion: (views[id]?.count ?? 0) > 0
        ? Math.round(((sold[id] ?? 0) / views[id].count) * 100)
        : 0,
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);
}

export default function AnalyticsScreen() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [days, setDays] = useState(30);
  const [analyticsData, setAnalyticsData] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isRestaurant, setIsRestaurant] = useState(false);

  async function load() {
    if (!user) return;
    const st = await getStoreByVendorId(user.uid);
    if (st) setIsRestaurant(st.storeType === 'restaurant');
    const s = storeId || st?.id;
    if (!s) { setLoading(false); setRefreshing(false); return; }
    if (!storeId) setStoreId(s);
    const [data, o] = await Promise.all([
      getAnalytics(s, 90), // always fetch 90 days so slicing works for all periods
      getOrdersForStore(s),
    ]);
    setAnalyticsData(data);
    setOrders(o);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  // Slice to selected period (matching web: data.slice(-days))
  const periodData = analyticsData.slice(-days);

  // Aggregates — matching web helpers exactly
  const totalVisits       = sumStoreViews(periodData);
  const totalProductViews = sumMap(periodData, 'productViews');
  const totalCartAdds     = sumMap(periodData, 'cartAdds');

  const completedOrders = orders.filter(o => COMPLETED.has(o.status));
  const conversionRate  = totalVisits > 0
    ? ((completedOrders.length / totalVisits) * 100).toFixed(1) + '%'
    : '0%';

  // Revenue from period orders
  const getDate = (ts: any) => ts?.toDate ? ts.toDate() : new Date(ts);
  const cutoff  = new Date(); cutoff.setDate(cutoff.getDate() - days);
  const paidOrders = orders.filter(o => getDate(o.createdAt) >= cutoff && COMPLETED.has(o.status));
  const revenue    = paidOrders.reduce((s: number, o: any) => s + (o.total ?? 0), 0);
  const orderCount = paidOrders.length;
  const avgOrder   = orderCount ? revenue / orderCount : 0;

  // Previous period growth
  const prevCutoff = new Date(); prevCutoff.setDate(prevCutoff.getDate() - days * 2);
  const prevRevenue = orders
    .filter(o => { const d = getDate(o.createdAt); return d >= prevCutoff && d < cutoff && COMPLETED.has(o.status); })
    .reduce((s: number, o: any) => s + (o.total ?? 0), 0);
  const growthPct = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue * 100) : null;
  const growthUp  = growthPct !== null && growthPct >= 0;

  // Bar chart — 14-day daily store visits with filled gaps
  const chartData = fillDates(analyticsData, 14);
  const chartVals = chartData.map(d => Number(d.storeViews) || 0);
  const maxVal    = Math.max(...chartVals, 1);

  // Product performance
  const productPerf = aggregateProducts(periodData, orders);

  const metricChips = [
    { label: 'Store Visits',  value: String(totalVisits),       icon: 'eye-outline'         as const, iconBg: '#EFF6FF', iconColor: '#3B82F6' },
    { label: isRestaurant ? 'Menu Views' : 'Product Views', value: String(totalProductViews), icon: 'cube-outline'        as const, iconBg: '#EEF0FF', iconColor: '#6B6CF4' },
    { label: 'Add to Cart',   value: String(totalCartAdds),     icon: 'bag-outline'         as const, iconBg: '#ECFDF5', iconColor: '#10B981' },
    { label: 'Conversion',    value: conversionRate,             icon: 'trending-up-outline' as const, iconBg: '#FFF7ED', iconColor: '#F59E0B' },
  ];

  if (loading) return <Spinner />;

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
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
              <View>
                <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>Analytics</Text>
                <Text style={{ color: '#8E8E93', fontSize: 13, marginTop: 3 }}>Track your store performance</Text>
              </View>
              <TouchableOpacity style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
                <Ionicons name="download-outline" size={18} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Period pills */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {PERIODS.map(p => (
                <TouchableOpacity
                  key={p.key}
                  onPress={() => setDays(p.key)}
                  style={{
                    paddingHorizontal: 22, paddingVertical: 9, borderRadius: 20,
                    backgroundColor: days === p.key ? '#fff' : 'rgba(255,255,255,0.08)',
                    borderWidth: 1,
                    borderColor: days === p.key ? '#fff' : 'rgba(255,255,255,0.12)',
                  }}
                >
                  <Text style={{ color: days === p.key ? '#0D0D0D' : '#8E8E93', fontSize: 13, fontWeight: '700' }}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{ backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 20, paddingHorizontal: 16, paddingBottom: 110, gap: 16, flex: 1 }}>

          {/* Revenue card */}
          <View style={{ backgroundColor: '#14142A', borderRadius: 20, padding: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ color: '#8E8E93', fontSize: 12 }}>Last {days} days</Text>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#6B6CF4', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="trending-up" size={17} color="#fff" />
              </View>
            </View>
            <Text style={{ color: '#8E8E93', fontSize: 11, marginBottom: 4 }}>Total Revenue</Text>
            <Text style={{ color: '#fff', fontSize: 36, fontWeight: '800', letterSpacing: -1, marginBottom: 12 }}>
              {formatCurrency(revenue)}
            </Text>
            {growthPct !== null && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <View style={{ backgroundColor: growthUp ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)', flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 }}>
                  <Ionicons name={growthUp ? 'arrow-up' : 'arrow-down'} size={10} color={growthUp ? '#10B981' : '#EF4444'} />
                  <Text style={{ color: growthUp ? '#10B981' : '#EF4444', fontSize: 11, fontWeight: '700' }}>
                    {Math.abs(growthPct).toFixed(1)}%
                  </Text>
                </View>
                <Text style={{ color: '#8E8E93', fontSize: 11 }}>vs previous period</Text>
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 28 }}>
              <View>
                <Text style={{ color: '#555560', fontSize: 10, marginBottom: 4 }}>ORDERS</Text>
                <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>{orderCount}</Text>
              </View>
              <View>
                <Text style={{ color: '#555560', fontSize: 10, marginBottom: 4 }}>AVG ORDER</Text>
                <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>{formatCurrency(avgOrder)}</Text>
              </View>
            </View>
          </View>

          {/* 4 metric chips */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {metricChips.map(chip => (
              <View key={chip.label} style={{ flex: 1, backgroundColor: '#fff', borderRadius: 16, paddingVertical: 16, paddingHorizontal: 6, alignItems: 'center' }}>
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: chip.iconBg, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                  <Ionicons name={chip.icon} size={17} color={chip.iconColor} />
                </View>
                <Text style={{ color: '#0D0D0D', fontSize: 16, fontWeight: '700', textAlign: 'center' }} numberOfLines={1}>
                  {chip.value}
                </Text>
                <Text style={{ color: '#8E8E93', fontSize: 9, marginTop: 3, textAlign: 'center' }}>
                  {chip.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Daily Store Visits chart */}
          <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700' }}>Daily Store Visits</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#6B6CF4' }} />
                <Text style={{ color: '#8E8E93', fontSize: 11 }}>Last 14 days</Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 88 }}>
              {chartData.map((d: any, i: number) => {
                const val = chartVals[i];
                const h = val > 0 ? Math.max((val / maxVal) * 84, 4) : 3;
                return (
                  <View key={d.date} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 88 }}>
                    <View style={{
                      width: '100%', height: h,
                      backgroundColor: i === chartData.length - 1 ? '#6B6CF4' : 'rgba(107,108,244,0.22)',
                      borderRadius: 5,
                    }} />
                  </View>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
              <Text style={{ color: '#C7C7CC', fontSize: 9 }}>{chartData[0]?.date?.slice(5)}</Text>
              <Text style={{ color: '#C7C7CC', fontSize: 9 }}>{chartData[chartData.length - 1]?.date?.slice(5)}</Text>
            </View>
          </View>

          {/* Product Performance */}
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Text style={{ color: '#0D0D0D', fontSize: 17, fontWeight: '700' }}>{isRestaurant ? 'Menu Performance' : 'Product Performance'}</Text>
              <Text style={{ color: '#6B6CF4', fontSize: 13, fontWeight: '600' }}>Top {productPerf.length || 5}</Text>
            </View>

            <View style={{ backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden' }}>
              {productPerf.length > 0 ? productPerf.map((item, i) => (
                <View key={item.id} style={{ borderBottomWidth: i < productPerf.length - 1 ? 1 : 0, borderBottomColor: '#F2F2F7' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 }}>
                    {/* Rank */}
                    <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: i === 0 ? '#6B6CF4' : '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Text style={{ color: i === 0 ? '#fff' : '#8E8E93', fontSize: 12, fontWeight: '800' }}>{i + 1}</Text>
                    </View>
                    {/* Name + sub-stats */}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '600', marginBottom: 3 }} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Text style={{ color: '#8E8E93', fontSize: 10 }}>{item.views} views</Text>
                        <Text style={{ color: '#8E8E93', fontSize: 10 }}>{item.cartAdds} cart adds</Text>
                        <Text style={{ color: '#8E8E93', fontSize: 10 }}>{item.unitsSold} sold</Text>
                      </View>
                    </View>
                    {/* Conversion */}
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '700' }}>{item.conversion}%</Text>
                      <Text style={{ color: '#8E8E93', fontSize: 9, marginTop: 2 }}>conversion</Text>
                    </View>
                  </View>
                  {/* Mini progress bar */}
                  <View style={{ marginHorizontal: 16, marginBottom: 12, height: 3, backgroundColor: '#F2F2F7', borderRadius: 2 }}>
                    <View style={{ width: `${Math.min(item.conversion, 100)}%`, height: 3, backgroundColor: '#6B6CF4', borderRadius: 2 }} />
                  </View>
                </View>
              )) : (
                <View style={{ paddingVertical: 36, alignItems: 'center' }}>
                  <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                    <Ionicons name="bar-chart-outline" size={24} color="#8E8E93" />
                  </View>
                  <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700', marginBottom: 4 }}>No data yet</Text>
                  <Text style={{ color: '#8E8E93', fontSize: 12, textAlign: 'center', lineHeight: 18 }}>
                    Data will appear as customers browse your store.
                  </Text>
                </View>
              )}
            </View>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}
