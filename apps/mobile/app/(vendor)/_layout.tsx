import { Stack } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';

export default function VendorLayout() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user || (profile && profile.role !== 'vendor')) {
      router.replace('/(auth)/login');
    }
  }, [user, profile, loading]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#0A0A0A" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="order/[id]" options={{ headerShown: true, title: 'Order Details', headerBackTitle: 'Orders' }} />
      <Stack.Screen name="product/new" options={{ headerShown: true, title: 'Add Product', headerBackTitle: 'Products' }} />
      <Stack.Screen name="product/[id]" options={{ headerShown: true, title: 'Edit Product', headerBackTitle: 'Products' }} />
      <Stack.Screen name="customer/[email]" options={{ headerShown: true, title: 'Customer', headerBackTitle: 'Customers' }} />
      <Stack.Screen name="plan-upgrade/[planId]" options={{ headerShown: true, title: 'Upgrade Plan', headerBackTitle: 'Plan' }} />
      <Stack.Screen name="categories" options={{ headerShown: true, title: 'Categories', headerBackTitle: 'More' }} />
      <Stack.Screen name="returns" options={{ headerShown: true, title: 'Returns', headerBackTitle: 'More' }} />
      <Stack.Screen name="customers" options={{ headerShown: true, title: 'Customers', headerBackTitle: 'More' }} />
      <Stack.Screen name="reviews" options={{ headerShown: true, title: 'Reviews', headerBackTitle: 'More' }} />
      <Stack.Screen name="discounts" options={{ headerShown: true, title: 'Discounts', headerBackTitle: 'More' }} />
      <Stack.Screen name="analytics" options={{ headerShown: true, title: 'Analytics', headerBackTitle: 'More' }} />
      <Stack.Screen name="referrals" options={{ headerShown: true, title: 'Referrals', headerBackTitle: 'More' }} />
      <Stack.Screen name="plan" options={{ headerShown: true, title: 'Plan & Billing', headerBackTitle: 'More' }} />
      <Stack.Screen name="settings/index" options={{ headerShown: true, title: 'Settings', headerBackTitle: 'More' }} />
      <Stack.Screen name="settings/profile" options={{ headerShown: true, title: 'Store Profile', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="settings/social" options={{ headerShown: true, title: 'Social Links', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="settings/url" options={{ headerShown: true, title: 'Store URL & Domain', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="settings/promotions" options={{ headerShown: true, title: 'Promotions', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="settings/sections" options={{ headerShown: true, title: 'Sections', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="settings/payment" options={{ headerShown: true, title: 'Payment Settings', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="settings/delivery" options={{ headerShown: true, title: 'Delivery Zones', headerBackTitle: 'Settings' }} />
    </Stack>
  );
}
