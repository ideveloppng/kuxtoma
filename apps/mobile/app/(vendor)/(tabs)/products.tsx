import { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, Alert, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getProductsForStore, updateProduct, deleteProduct } from '../../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import type { Store, Product } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

export default function ProductsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingId, setTogglingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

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

  useFocusEffect(useCallback(() => { load(); }, [user]));

  async function toggleActive(product: Product) {
    if (!store || togglingId) return;
    setTogglingId(product.id);
    try {
      const next = !product.isActive;
      await updateProduct(store.id, product.id, { isActive: next });
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, isActive: next } : p));
    } finally {
      setTogglingId('');
    }
  }

  async function handleDelete(product: Product) {
    if (!store) return;
    Alert.alert('Delete Product', `Delete "${product.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          setDeletingId(product.id);
          try {
            await deleteProduct(store.id, product.id);
            setProducts(prev => prev.filter(p => p.id !== product.id));
            Toast.show({ type: 'success', text1: 'Product deleted' });
          } finally {
            setDeletingId('');
          }
        },
      },
    ]);
  }

  function handleAdd() {
    const starterCap = (store?.plan === 'starter' || !store?.plan) && products.length >= 20;
    if (starterCap) {
      Toast.show({ type: 'error', text1: 'Upgrade your plan to add more ' + (store?.storeType === 'restaurant' ? 'menu items' : 'products') });
      return;
    }
    router.push('/(vendor)/product/new');
  }

  const liveCount     = products.filter(p => p.isActive).length;
  const isRestaurant  = store?.storeType === 'restaurant';
  const lowStockCount = isRestaurant
    ? products.filter(p => p.isSoldOut).length
    : products.filter(p => (p.stock ?? 0) > 0 && (p.stock ?? 0) < 5).length;
  const featuredCount = products.filter(p => p.isFeatured).length;

  const chips = [
    { label: isRestaurant ? 'Menu Items' : 'Total Products', value: String(products.length), icon: 'cube-outline'          as const, iconBg: '#EEF0FF', iconColor: '#6B6CF4' },
    { label: 'Live',           value: String(liveCount),       icon: 'pricetag-outline'       as const, iconBg: '#ECFDF5', iconColor: '#10B981' },
    { label: isRestaurant ? 'Sold Out' : 'Low Stock', value: String(lowStockCount),   icon: 'archive-outline'        as const, iconBg: '#FFF7ED', iconColor: '#F59E0B' },
    { label: 'Featured',       value: String(featuredCount),   icon: 'eye-outline'            as const, iconBg: '#EFF6FF', iconColor: '#3B82F6' },
  ];

  if (loading) return <Spinner />;

  // Fashion / Salon: show a type-specific landing instead of the product list
  if (store?.storeType === 'fashion') {
    const fashionLinks = [
      { label: 'Styles',                 sub: 'Your design portfolio',       icon: 'color-palette-outline', route: '/(vendor)/fashion/styles' },
      { label: 'Categories',             sub: 'Organise your styles',        icon: 'grid-outline',          route: '/(vendor)/fashion/categories' },
      { label: 'Fabrics & Measurements', sub: 'Templates & fabric catalog',  icon: 'cut-outline',           route: '/(vendor)/fashion/template' },
      { label: 'Custom Orders',          sub: 'Manage bespoke requests',     icon: 'clipboard-outline',     route: '/(vendor)/fashion/orders' },
    ] as const;
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>Fashion Studio</Text>
            <Text style={{ color: '#8E8E93', fontSize: 13, marginTop: 4 }}>{store.name}</Text>
          </View>
        </SafeAreaView>
        <View style={{ flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 16, paddingBottom: 110 }}>
          <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10, marginLeft: 4 }}>Manage</Text>
          <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
            {fashionLinks.map((item, i) => (
              <TouchableOpacity key={item.route} onPress={() => router.push(item.route as any)}
                style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: i < fashionLinks.length - 1 ? 1 : 0, borderBottomColor: '#F2F2F7' }}
              >
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                  <Ionicons name={item.icon as any} size={20} color="#6B6CF4" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>{item.label}</Text>
                  <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 1 }}>{item.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    );
  }

  if (store?.storeType === 'salon') {
    const salonLinks = [
      { label: 'Services',      sub: 'What you offer & pricing',      icon: 'cut-outline',         route: '/(vendor)/salon/services' },
      { label: 'Categories',    sub: 'Organise your services',        icon: 'grid-outline',        route: '/(vendor)/salon/categories' },
      { label: 'Appointments',  sub: 'Upcoming & past bookings',      icon: 'calendar-outline',    route: '/(vendor)/salon/appointments' },
      { label: 'Availability',  sub: 'Working hours & slot config',   icon: 'time-outline',        route: '/(vendor)/salon/availability' },
      { label: 'Blocked Dates', sub: 'Days & times you are closed',   icon: 'ban-outline',         route: '/(vendor)/salon/blocked' },
    ] as const;
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>Salon Studio</Text>
            <Text style={{ color: '#8E8E93', fontSize: 13, marginTop: 4 }}>{store.name}</Text>
          </View>
        </SafeAreaView>
        <View style={{ flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 16, paddingBottom: 110 }}>
          <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10, marginLeft: 4 }}>Manage</Text>
          <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
            {salonLinks.map((item, i) => (
              <TouchableOpacity key={item.route} onPress={() => router.push(item.route as any)}
                style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: i < salonLinks.length - 1 ? 1 : 0, borderBottomColor: '#F2F2F7' }}
              >
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                  <Ionicons name={item.icon as any} size={20} color="#6B6CF4" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>{item.label}</Text>
                  <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 1 }}>{item.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            tintColor="#fff"
          />
        }
      >
        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 }}>

            {/* Title row */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
              <View>
                <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>{isRestaurant ? 'Menu' : 'Products'}</Text>
                <Text style={{ color: '#8E8E93', fontSize: 13, marginTop: 3 }}>
                  Manage and grow your store catalog
                </Text>
              </View>
              <TouchableOpacity style={{
                width: 40, height: 40, borderRadius: 20,
                backgroundColor: '#1C1C1E',
                alignItems: 'center', justifyContent: 'center',
                marginTop: 4,
              }}>
                <Ionicons name="search-outline" size={18} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Add new product — purple CTA banner */}
            <TouchableOpacity
              onPress={handleAdd}
              style={{
                backgroundColor: '#6B6CF4',
                borderRadius: 18,
                padding: 16,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <View style={{
                width: 48, height: 48, borderRadius: 13,
                backgroundColor: 'rgba(255,255,255,0.15)',
                alignItems: 'center', justifyContent: 'center',
                marginRight: 14,
              }}>
                <Ionicons name="bag-add-outline" size={22} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{isRestaurant ? 'Add Menu Item' : 'Add New Product'}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 }}>
                  {isRestaurant ? 'Add a dish or drink to your menu' : 'Create and list a new product in your store'}
                </Text>
              </View>
              <View style={{
                width: 36, height: 36, borderRadius: 18,
                backgroundColor: '#fff',
                alignItems: 'center', justifyContent: 'center',
                marginLeft: 10,
              }}>
                <Ionicons name="chevron-forward" size={16} color="#6B6CF4" />
              </View>
            </TouchableOpacity>

          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1,
          backgroundColor: '#F2F2F7',
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingTop: 20,
          paddingHorizontal: 16,
          paddingBottom: 110,
          gap: 16,
        }}>

          {/* Stat chips */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {chips.map(chip => (
              <View key={chip.label} style={{
                flex: 1,
                backgroundColor: '#fff',
                borderRadius: 16,
                paddingVertical: 16,
                paddingHorizontal: 8,
                alignItems: 'center',
              }}>
                <View style={{
                  width: 36, height: 36, borderRadius: 10,
                  backgroundColor: chip.iconBg,
                  alignItems: 'center', justifyContent: 'center',
                  marginBottom: 10,
                }}>
                  <Ionicons name={chip.icon} size={17} color={chip.iconColor} />
                </View>
                <Text style={{ color: '#0D0D0D', fontSize: 18, fontWeight: '700', textAlign: 'center' }}>
                  {chip.value}
                </Text>
                <Text style={{ color: '#8E8E93', fontSize: 10, marginTop: 3, textAlign: 'center' }}>
                  {chip.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Products list */}
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Text style={{ color: '#0D0D0D', fontSize: 17, fontWeight: '700' }}>{isRestaurant ? 'All Items' : 'All Products'}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Text style={{ color: '#8E8E93', fontSize: 12 }}>Newest first</Text>
                  <Ionicons name="chevron-down" size={12} color="#8E8E93" />
                </View>
                <TouchableOpacity style={{
                  width: 32, height: 32, borderRadius: 8,
                  backgroundColor: '#fff',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  <Ionicons name="options-outline" size={16} color="#0D0D0D" />
                </TouchableOpacity>
              </View>
            </View>

            {products.length === 0 ? (
              <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 36, alignItems: 'center' }}>
                <View style={{
                  width: 56, height: 56, borderRadius: 28,
                  backgroundColor: '#F2F2F7',
                  alignItems: 'center', justifyContent: 'center',
                  marginBottom: 14,
                }}>
                  <Ionicons name="cube-outline" size={24} color="#8E8E93" />
                </View>
                <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>{isRestaurant ? 'Your menu is empty' : 'No products yet'}</Text>
                <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center', lineHeight: 20 }}>
                  {isRestaurant ? 'Tap "Add Menu Item" to add your first dish.' : 'Tap "Add New Product" to list your first item.'}
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {products.map(product => (
                  <View key={product.id} style={{
                    backgroundColor: '#fff',
                    borderRadius: 18,
                    padding: 14,
                    flexDirection: 'row',
                    gap: 12,
                  }}>
                    {/* Product image */}
                    {product.imageUrls?.[0] ? (
                      <Image
                        source={{ uri: product.imageUrls[0] }}
                        style={{ width: 80, height: 80, borderRadius: 12, backgroundColor: '#F2F2F7' }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={{
                        width: 80, height: 80, borderRadius: 12,
                        backgroundColor: '#F2F2F7',
                        alignItems: 'center', justifyContent: 'center',
                      }}>
                        <Ionicons name="cube-outline" size={28} color="#C7C7CC" />
                      </View>
                    )}

                    {/* Product info */}
                    <View style={{ flex: 1 }}>
                      {/* Name + live badge row */}
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700', flex: 1, marginRight: 8 }} numberOfLines={1}>
                          {product.name}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <TouchableOpacity onPress={() => toggleActive(product)} disabled={togglingId === product.id} style={{ opacity: togglingId === product.id ? 0.5 : 1 }}>
                            <View style={{
                              paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
                              backgroundColor: product.isActive ? 'rgba(16,185,129,0.1)' : '#F2F2F7',
                            }}>
                              <Text style={{
                                fontSize: 10, fontWeight: '700',
                                color: product.isActive ? '#10B981' : '#8E8E93',
                              }}>
                                {product.isActive ? 'LIVE' : 'OFF'}
                              </Text>
                            </View>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => router.push(`/(vendor)/product/${product.id}?storeId=${store?.id}`)}>
                            <Ionicons name="chevron-forward" size={14} color="#C7C7CC" />
                          </TouchableOpacity>
                        </View>
                      </View>

                      {/* Price */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                        {product.salePrice ? (
                          <>
                            <Text style={{ fontSize: 14, fontWeight: '700', color: '#EF4444' }}>
                              {formatCurrency(product.salePrice)}
                            </Text>
                            <Text style={{ fontSize: 12, color: '#C7C7CC', textDecorationLine: 'line-through' }}>
                              {formatCurrency(product.price)}
                            </Text>
                          </>
                        ) : (
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>
                            {formatCurrency(product.price)}
                          </Text>
                        )}
                      </View>

                      {/* Badges + actions row */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          {/* Stock badge (menu items show availability instead) */}
                          {isRestaurant ? (
                            <View style={{
                              paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
                              backgroundColor: product.isSoldOut ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
                            }}>
                              <Text style={{ fontSize: 10, fontWeight: '700', color: product.isSoldOut ? '#EF4444' : '#10B981' }}>
                                {product.isSoldOut ? 'SOLD OUT' : 'AVAILABLE'}
                              </Text>
                            </View>
                          ) : (
                          <View style={{
                            paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
                            backgroundColor: (product.stock ?? 0) === 0
                              ? 'rgba(239,68,68,0.1)'
                              : (product.stock ?? 0) < 5
                                ? 'rgba(245,158,11,0.1)'
                                : '#F2F2F7',
                          }}>
                            <Text style={{
                              fontSize: 10, fontWeight: '700',
                              color: (product.stock ?? 0) === 0
                                ? '#EF4444'
                                : (product.stock ?? 0) < 5
                                  ? '#F59E0B'
                                  : '#737373',
                            }}>
                              {product.stock ?? 0} LEFT
                            </Text>
                          </View>
                          )}
                          {/* Featured badge */}
                          {product.isFeatured && (
                            <View style={{
                              paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
                              backgroundColor: 'rgba(107,108,244,0.08)',
                            }}>
                              <Text style={{ fontSize: 10, fontWeight: '700', color: '#6B6CF4' }}>
                                FEATURED
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Action buttons */}
                        <View style={{ flexDirection: 'row', gap: 12 }}>
                          <TouchableOpacity onPress={() => router.push(`/(vendor)/product/${product.id}?storeId=${store?.id}`)}>
                            <Ionicons name="create-outline" size={18} color="#737373" />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDelete(product)} disabled={deletingId === product.id} style={{ opacity: deletingId === product.id ? 0.4 : 1 }}>
                            <Ionicons name="trash-outline" size={18} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

        </View>
      </ScrollView>
    </View>
  );
}
