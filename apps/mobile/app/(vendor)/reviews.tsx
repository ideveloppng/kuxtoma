import { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getStoreProductReviews, getOrdersWithRatings } from '../../lib/firestore';
import { formatDate } from '@kuxtoma/core';
import { Card, Spinner, EmptyState, Badge } from '../../components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';

const TABS = [
  { key: 'products', label: 'Product Reviews' },
  { key: 'orders', label: 'Order Ratings' },
];

function Stars({ rating }: { rating: number }) {
  return (
    <View className="flex-row gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Ionicons key={i} name={i <= rating ? 'star' : 'star-outline'} size={12} color={i <= rating ? '#F59E0B' : '#CCCCCC'} />
      ))}
    </View>
  );
}

export default function ReviewsScreen() {
  const { user } = useAuth();
  const [tab, setTab] = useState('products');
  const [productReviews, setProductReviews] = useState<any[]>([]);
  const [orderRatings, setOrderRatings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      const [pr, or] = await Promise.all([
        getStoreProductReviews(s.id),
        getOrdersWithRatings(s.id),
      ]);
      setProductReviews(pr);
      setOrderRatings(or);
      setLoading(false);
    }
    init();
  }, [user]);

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <View className="bg-white border-b border-[#E5E5E5]">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10, gap: 6 }}>
          {TABS.map(t => (
            <TouchableOpacity
              key={t.key}
              onPress={() => setTab(t.key)}
              className={`px-3 py-1.5 ${tab === t.key ? 'bg-[#0A0A0A]' : 'bg-[#F5F5F5]'}`}
            >
              <Text className={`text-[10px] font-bold uppercase tracking-widest ${tab === t.key ? 'text-white' : 'text-[#737373]'}`}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {tab === 'products' ? (
        <FlatList
          data={productReviews}
          keyExtractor={r => r.id}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
          ListEmptyComponent={<EmptyState title="No reviews yet" description="Product reviews will appear here." />}
          renderItem={({ item: review }) => (
            <Card className="p-4">
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-1 mr-3">
                  <Text className="text-sm font-bold text-[#0A0A0A]">{review.reviewerName ?? 'Anonymous'}</Text>
                  <Text className="text-[11px] text-[#737373] mt-0.5">{formatDate(review.createdAt)}</Text>
                </View>
                <Stars rating={review.rating ?? 0} />
              </View>
              {review.comment && (
                <Text className="text-sm text-[#737373]">{review.comment}</Text>
              )}
              {review.productName && (
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA] mt-2">
                  {review.productName}
                </Text>
              )}
            </Card>
          )}
        />
      ) : (
        <FlatList
          data={orderRatings}
          keyExtractor={o => o.id}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
          ListEmptyComponent={<EmptyState title="No ratings yet" description="Order ratings will appear here." />}
          renderItem={({ item: order }) => (
            <Card className="p-4">
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-1 mr-3">
                  <Text className="text-sm font-bold text-[#0A0A0A]">{order.customerName ?? order.customerEmail}</Text>
                  <Text className="text-[11px] text-[#737373] mt-0.5">{formatDate(order.createdAt)}</Text>
                </View>
                <Stars rating={order.customerRating ?? 0} />
              </View>
              {order.customerFeedback && (
                <Text className="text-sm text-[#737373]">{order.customerFeedback}</Text>
              )}
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
}
