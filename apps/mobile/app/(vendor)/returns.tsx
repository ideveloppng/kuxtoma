import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ScrollView, Linking } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getReturnRequestsForStore, updateReturnRequest } from '../../lib/firestore';
import { formatDate } from '@kuxtoma/core';
import type { ReturnRequest } from '@kuxtoma/core';
import { Badge, Card, Spinner, EmptyState } from '../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

const FILTERS = [
  { key: 'open', label: 'Open' },
  { key: 'resolved', label: 'Resolved' },
];

export default function ReturnsScreen() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [filter, setFilter] = useState('open');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setReturns(await getReturnRequestsForStore(s.id));
      setLoading(false);
    }
    init();
  }, [user]);

  async function handleResolve(ret: ReturnRequest) {
    try {
      await updateReturnRequest(ret.id, { status: 'resolved' });
      setReturns(prev => prev.map(r => r.id === ret.id ? { ...r, status: 'resolved' } : r));
      Toast.show({ type: 'success', text1: 'Return marked as resolved' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update return' });
    }
  }

  const filtered = returns.filter(r =>
    filter === 'open' ? r.status !== 'resolved' : r.status === 'resolved'
  );

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <View className="bg-white border-b border-[#E5E5E5]">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10, gap: 6 }}>
          {FILTERS.map(f => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              className={`px-3 py-1.5 ${filter === f.key ? 'bg-[#0A0A0A]' : 'bg-[#F5F5F5]'}`}
            >
              <Text className={`text-[10px] font-bold uppercase tracking-widest ${filter === f.key ? 'text-white' : 'text-[#737373]'}`}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={r => r.id}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
        ListEmptyComponent={<EmptyState title={`No ${filter} returns`} description="Return requests will appear here." />}
        renderItem={({ item: ret }) => (
          <Card className="p-4">
            <View className="flex-row items-start justify-between mb-2">
              <View className="flex-1 mr-3">
                <Text className="text-sm font-bold text-[#0A0A0A]">{ret.customerName}</Text>
                <Text className="text-[11px] text-[#737373] mt-0.5">{formatDate(ret.createdAt as any)}</Text>
              </View>
              <Badge variant={ret.status === 'resolved' ? 'success' : 'warning'}>
                {ret.status ?? 'open'}
              </Badge>
            </View>
            <Text className="text-sm text-[#737373] mb-3">{ret.reason}</Text>
            <View className="flex-row gap-2">
              {ret.customerPhone && (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`https://wa.me/${ret.customerPhone?.replace(/\D/g, '')}`)}
                  className="flex-row items-center gap-1.5 bg-green-50 border border-green-200 px-3 py-2"
                >
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-green-700">WhatsApp</Text>
                </TouchableOpacity>
              )}
              {ret.status !== 'resolved' && (
                <TouchableOpacity
                  onPress={() => handleResolve(ret)}
                  className="flex-row items-center gap-1.5 bg-[#0A0A0A] px-3 py-2"
                >
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-white">Mark Resolved</Text>
                </TouchableOpacity>
              )}
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
