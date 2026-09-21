import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, RefreshControl, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getAllCustomersForStore, getOrdersForStore } from '../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import type { Order } from '@kuxtoma/core';
import { Spinner } from '../../components/ui';

function getInitials(name: string) {
  return name.split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || '?';
}

const AVATAR_COLORS = ['#6B6CF4', '#10B981', '#F59E0B', '#EF4444', '#3B82F6', '#8B5CF6'];
function avatarColor(str: string) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

const PAID_STATUSES = ['paid', 'processing', 'ready', 'shipped', 'delivered'];

interface CustomerRow {
  id: string;
  name: string;
  email: string;
  totalSpend: number;
  orderCount: number;
}

export default function CustomersScreen() {
  const { user }  = useAuth();
  const router    = useRouter();
  const [storeId, setStoreId]       = useState('');
  const [customers, setCustomers]   = useState<CustomerRow[]>([]);
  const [search, setSearch]         = useState('');
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    if (!user) return;
    const s = await getStoreByVendorId(user.uid);
    if (!s) { setLoading(false); setRefreshing(false); return; }
    setStoreId(s.id);

    // Fetch both in parallel
    const [rawCustomers, orders] = await Promise.all([
      getAllCustomersForStore(s.id),
      getOrdersForStore(s.id),
    ]);

    // Aggregate spend and order count per customer email from orders
    const statsByEmail: Record<string, { totalSpend: number; orderCount: number }> = {};
    for (const order of orders as Order[]) {
      const email = order.customerEmail?.toLowerCase();
      if (!email) continue;
      if (!statsByEmail[email]) statsByEmail[email] = { totalSpend: 0, orderCount: 0 };
      statsByEmail[email].orderCount += 1;
      if (PAID_STATUSES.includes(order.status)) {
        statsByEmail[email].totalSpend += order.total ?? 0;
      }
    }

    const rows: CustomerRow[] = rawCustomers.map((c: any) => {
      const email = (c.email ?? '').toLowerCase();
      const stats = statsByEmail[email] ?? { totalSpend: 0, orderCount: 0 };
      return {
        id:         c.id ?? email,
        name:       c.displayName ?? c.name ?? email.split('@')[0],
        email:      c.email ?? '',
        totalSpend: stats.totalSpend,
        orderCount: stats.orderCount,
      };
    });

    setCustomers(rows);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  const filtered = customers.filter(c => {
    const q = search.toLowerCase();
    return !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
  });

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#fff" />}
      >
        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Customers</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>{customers.length} total customer{customers.length !== 1 ? 's' : ''}</Text>
              </View>
            </View>

            {/* Search bar */}
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 10,
              backgroundColor: '#1C1C1E', borderRadius: 14,
              paddingHorizontal: 14, paddingVertical: 12,
              borderWidth: 1, borderColor: '#2C2C2E',
            }}>
              <Ionicons name="search-outline" size={16} color="#555" />
              <TextInput
                style={{ flex: 1, fontSize: 14, color: '#fff' }}
                placeholder="Search by name or email…"
                placeholderTextColor="#555"
                value={search}
                onChangeText={setSearch}
                returnKeyType="search"
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={16} color="#555" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48,
        }}>

          {filtered.length === 0 ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center', marginTop: 4 }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                <Ionicons name="people-outline" size={22} color="#8E8E93" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>
                {search ? 'No results found' : 'No customers yet'}
              </Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center' }}>
                {search ? 'Try a different name or email.' : 'Customers who order from your store will appear here.'}
              </Text>
            </View>
          ) : (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', marginTop: 4 }}>
              {filtered.map((customer, i) => {
                const initials = getInitials(customer.name);
                const bgColor  = avatarColor(customer.email);
                return (
                  <TouchableOpacity
                    key={customer.id}
                    onPress={() => router.push(`/(vendor)/customer/${encodeURIComponent(customer.email)}?storeId=${storeId}`)}
                    style={{
                      flexDirection: 'row', alignItems: 'center',
                      paddingHorizontal: 16, paddingVertical: 14,
                      borderBottomWidth: i < filtered.length - 1 ? 1 : 0,
                      borderBottomColor: '#F2F2F7',
                    }}
                  >
                    {/* Avatar */}
                    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: bgColor, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800' }}>{initials}</Text>
                    </View>

                    {/* Info */}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '600' }} numberOfLines={1}>
                        {customer.name}
                      </Text>
                      <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 1 }} numberOfLines={1}>
                        {customer.email}
                      </Text>
                    </View>

                    {/* Stats */}
                    <View style={{ alignItems: 'flex-end', marginRight: 8 }}>
                      <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '700' }}>
                        {formatCurrency(customer.totalSpend)}
                      </Text>
                      <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 1 }}>
                        {customer.orderCount} order{customer.orderCount !== 1 ? 's' : ''}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
