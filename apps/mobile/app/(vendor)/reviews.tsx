import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getStoreProductReviews, getOrdersWithRatings } from '../../lib/firestore';
import { Spinner } from '../../components/ui';

type Tab = 'products' | 'orders';

function Stars({ rating }: { rating: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map(i => (
        <Ionicons key={i} name={i <= rating ? 'star' : 'star-outline'} size={13} color={i <= rating ? '#F59E0B' : '#D1D1D6'} />
      ))}
    </View>
  );
}

function fmtDate(ts: any): string {
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function avgRating(items: any[], key: string) {
  if (!items.length) return 0;
  return items.reduce((s, i) => s + (Number(i[key]) || 0), 0) / items.length;
}

export default function ReviewsScreen() {
  const { user } = useAuth();
  const router   = useRouter();
  const [tab, setTab]                   = useState<Tab>('products');
  const [productReviews, setProduct]    = useState<any[]>([]);
  const [orderRatings, setOrders]       = useState<any[]>([]);
  const [loading, setLoading]           = useState(true);
  const [isRestaurant, setIsRestaurant] = useState(false);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setIsRestaurant(s.storeType === 'restaurant');
      const [pr, or] = await Promise.all([getStoreProductReviews(s.id), getOrdersWithRatings(s.id)]);
      setProduct(pr); setOrders(or); setLoading(false);
    }
    init();
  }, [user]);

  if (loading) return <Spinner />;

  const avgProduct = avgRating(productReviews, 'rating');
  const avgOrder   = avgRating(orderRatings, 'customerRating');
  const activeList = tab === 'products' ? productReviews : orderRatings;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>

        {/* Dark header */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Reviews</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>Customer feedback for your store</Text>
              </View>
            </View>

            {/* Rating summary chips */}
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
              <View style={{ flex: 1, backgroundColor: '#1C1C1E', borderRadius: 14, padding: 14, alignItems: 'center' }}>
                <Text style={{ color: '#F59E0B', fontSize: 22, fontWeight: '800' }}>
                  {productReviews.length ? avgProduct.toFixed(1) : '—'}
                </Text>
                <Stars rating={Math.round(avgProduct)} />
                <Text style={{ color: '#8E8E93', fontSize: 10, fontWeight: '600', marginTop: 6 }}>
                  {productReviews.length} Product Review{productReviews.length !== 1 ? 's' : ''}
                </Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#1C1C1E', borderRadius: 14, padding: 14, alignItems: 'center' }}>
                <Text style={{ color: '#F59E0B', fontSize: 22, fontWeight: '800' }}>
                  {orderRatings.length ? avgOrder.toFixed(1) : '—'}
                </Text>
                <Stars rating={Math.round(avgOrder)} />
                <Text style={{ color: '#8E8E93', fontSize: 10, fontWeight: '600', marginTop: 6 }}>
                  {orderRatings.length} Order Rating{orderRatings.length !== 1 ? 's' : ''}
                </Text>
              </View>
            </View>

            {/* Tab pills */}
            <View style={{ flexDirection: 'row', backgroundColor: '#1C1C1E', borderRadius: 14, padding: 4 }}>
              {(['products', 'orders'] as Tab[]).map(t => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setTab(t)}
                  style={{
                    flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 10,
                    backgroundColor: tab === t ? '#fff' : 'transparent',
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: tab === t ? '#0D0D0D' : '#555' }}>
                    {t === 'products' ? (isRestaurant ? 'Dish Reviews' : 'Product Reviews') : 'Order Ratings'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </SafeAreaView>

        {/* Light body */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 10,
        }}>

          {activeList.length === 0 ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center' }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#FFF7ED', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                <Ionicons name="star-outline" size={22} color="#F59E0B" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>No reviews yet</Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center' }}>
                {tab === 'products' ? (isRestaurant ? 'Dish reviews will appear here.' : 'Product reviews will appear here.') : 'Order ratings will appear here.'}
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {tab === 'products'
                ? productReviews.map(review => (
                  <View key={review.id} style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
                      <View style={{ flex: 1, marginRight: 12 }}>
                        <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>
                          {review.reviewerName ?? 'Anonymous'}
                        </Text>
                        <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 2 }}>
                          {fmtDate(review.createdAt)}
                        </Text>
                      </View>
                      <Stars rating={review.rating ?? 0} />
                    </View>
                    {review.comment ? (
                      <Text style={{ color: '#3C3C43', fontSize: 13, lineHeight: 19, marginBottom: 8 }}>
                        {review.comment}
                      </Text>
                    ) : null}
                    {review.productName ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#6B6CF4' }} />
                        <Text style={{ color: '#6B6CF4', fontSize: 11, fontWeight: '600' }}>{review.productName}</Text>
                      </View>
                    ) : null}
                  </View>
                ))
                : orderRatings.map(order => (
                  <View key={order.id} style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
                      <View style={{ flex: 1, marginRight: 12 }}>
                        <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>
                          {order.customerName ?? order.customerEmail ?? 'Customer'}
                        </Text>
                        <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 2 }}>
                          {fmtDate(order.createdAt)}
                        </Text>
                      </View>
                      <Stars rating={order.customerRating ?? 0} />
                    </View>
                    {order.customerFeedback ? (
                      <Text style={{ color: '#3C3C43', fontSize: 13, lineHeight: 19 }}>
                        {order.customerFeedback}
                      </Text>
                    ) : null}
                  </View>
                ))
              }
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
