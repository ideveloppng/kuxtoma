import { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getAllCustomersForStore } from '../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import { Card, Spinner, EmptyState } from '../../components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function CustomersScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [storeId, setStoreId] = useState('');
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setCustomers(await getAllCustomersForStore(s.id));
      setLoading(false);
    }
    init();
  }, [user]);

  const filtered = customers.filter(c => {
    const q = search.toLowerCase();
    return !q || c.name?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q);
  });

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <View className="bg-white border-b border-[#E5E5E5] px-4 py-3">
        <View className="flex-row items-center border border-[#E5E5E5] px-3 py-2 gap-2">
          <Ionicons name="search-outline" size={16} color="#AAAAAA" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search customers..."
            className="flex-1 text-sm text-[#0A0A0A]"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close" size={16} color="#AAAAAA" />
            </TouchableOpacity>
          )}
        </View>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={c => c.id ?? c.email}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
        ListEmptyComponent={<EmptyState title="No customers" description="Customers who have ordered from your store will appear here." />}
        renderItem={({ item: customer }) => (
          <TouchableOpacity
            onPress={() => router.push(`/(vendor)/customer/${encodeURIComponent(customer.email)}?storeId=${storeId}`)}
            activeOpacity={0.8}
          >
            <Card>
              <View className="flex-row items-center px-4 py-3">
                <View className="w-9 h-9 bg-[#F0F0F0] items-center justify-center mr-3">
                  <Text className="text-sm font-bold text-[#737373]">
                    {(customer.name ?? customer.email ?? '?')[0].toUpperCase()}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-[#0A0A0A]">{customer.name ?? customer.email}</Text>
                  <Text className="text-[11px] text-[#737373]">{customer.email}</Text>
                </View>
                <View className="items-end">
                  <Text className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(customer.totalSpend ?? 0)}</Text>
                  <Text className="text-[10px] text-[#AAAAAA]">{customer.orderCount ?? 0} orders</Text>
                </View>
              </View>
            </Card>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}
