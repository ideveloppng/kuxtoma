import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Image, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getProductsForStore, updateProduct, deleteProduct } from '../../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import type { Store, Product } from '@kuxtoma/core';
import { Badge, Spinner, EmptyState, Card, Button } from '../../../components/ui';
import Toast from 'react-native-toast-message';

export default function ProductsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    if (!user) return;
    const s = await getStoreByVendorId(user.uid);
    if (!s) { setLoading(false); return; }
    setStore(s);
    const p = await getProductsForStore(s.id);
    setProducts(p);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  async function toggleActive(product: Product) {
    if (!store) return;
    const next = !product.isActive;
    await updateProduct(store.id, product.id, { isActive: next });
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, isActive: next } : p));
  }

  async function handleDelete(product: Product) {
    if (!store) return;
    Alert.alert('Delete Product', `Delete "${product.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          await deleteProduct(store.id, product.id);
          setProducts(prev => prev.filter(p => p.id !== product.id));
          Toast.show({ type: 'success', text1: 'Product deleted' });
        },
      },
    ]);
  }

  const starterCap = (store?.plan === 'starter' || !store?.plan) && products.length >= 20;

  if (loading) return <Spinner />;

  return (
    <View className="flex-1 bg-[#F5F5F5]">
      <FlatList
        data={products}
        keyExtractor={p => p.id}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 100 }}
        refreshing={refreshing}
        onRefresh={() => { setRefreshing(true); load(); }}
        ListHeaderComponent={
          <View className="mb-2">
            {starterCap && (
              <View className="bg-amber-50 border border-amber-200 p-3 mb-3">
                <Text className="text-[10px] font-bold uppercase tracking-widest text-amber-700">
                  Starter plan — 20 product limit reached. Upgrade to add more.
                </Text>
              </View>
            )}
            <TouchableOpacity
              onPress={() => {
                if (starterCap) {
                  Toast.show({ type: 'error', text1: 'Upgrade your plan to add more products' });
                  return;
                }
                router.push('/(vendor)/product/new');
              }}
              className="bg-[#0A0A0A] py-3.5 items-center"
            >
              <Text className="text-[11px] font-bold uppercase tracking-widest text-white">+ Add Product</Text>
            </TouchableOpacity>
          </View>
        }
        ListEmptyComponent={
          <EmptyState title="No products" description="Add your first product to start selling." />
        }
        renderItem={({ item: product }) => (
          <Card>
            <View className="flex-row p-3 gap-3">
              {product.imageUrls?.[0] ? (
                <Image source={{ uri: product.imageUrls[0] }} className="w-16 h-16 bg-[#F5F5F5]" />
              ) : (
                <View className="w-16 h-16 bg-[#F0F0F0] items-center justify-center">
                  <Ionicons name="cube-outline" size={20} color="#AAAAAA" />
                </View>
              )}
              <View className="flex-1">
                <Text className="text-sm font-bold text-[#0A0A0A]" numberOfLines={1}>{product.name}</Text>
                <View className="flex-row items-center gap-2 mt-0.5">
                  {product.salePrice ? (
                    <>
                      <Text className="text-sm font-bold text-red-600">{formatCurrency(product.salePrice)}</Text>
                      <Text className="text-[11px] text-[#AAAAAA] line-through">{formatCurrency(product.price)}</Text>
                    </>
                  ) : (
                    <Text className="text-sm text-[#737373]">{formatCurrency(product.price)}</Text>
                  )}
                </View>
                <View className="flex-row items-center gap-2 mt-1">
                  <Badge variant={product.stock === 0 ? 'error' : product.stock < 5 ? 'warning' : 'neutral'}>
                    {product.stock} left
                  </Badge>
                  {product.isFeatured && <Badge variant="info">Featured</Badge>}
                </View>
              </View>
              <View className="items-end justify-between">
                <TouchableOpacity onPress={() => toggleActive(product)} className="py-1">
                  <Badge variant={product.isActive ? 'success' : 'neutral'}>
                    {product.isActive ? 'Live' : 'Off'}
                  </Badge>
                </TouchableOpacity>
                <View className="flex-row gap-3">
                  <TouchableOpacity onPress={() => router.push(`/(vendor)/product/${product.id}?storeId=${store?.id}`)}>
                    <Ionicons name="create-outline" size={18} color="#737373" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(product)}>
                    <Ionicons name="trash-outline" size={18} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Card>
        )}
      />
    </View>
  );
}
