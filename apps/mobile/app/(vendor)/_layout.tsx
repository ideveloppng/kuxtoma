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
      <Stack.Screen name="order/[id]" />
      <Stack.Screen name="product/new" />
      <Stack.Screen name="product/[id]" />
      <Stack.Screen name="customer/[email]" />
      <Stack.Screen name="plan-upgrade/[planId]" />
      <Stack.Screen name="categories" />
      <Stack.Screen name="returns" />
      <Stack.Screen name="customers" />
      <Stack.Screen name="reviews" />
      <Stack.Screen name="discounts" />
      <Stack.Screen name="analytics" />
      <Stack.Screen name="referrals" />
      <Stack.Screen name="plan" />
      <Stack.Screen name="settings/index" />
      <Stack.Screen name="settings/profile" />
      <Stack.Screen name="settings/social" />
      <Stack.Screen name="settings/url" />
      <Stack.Screen name="settings/promotions" />
      <Stack.Screen name="settings/sections" />
      <Stack.Screen name="settings/payment" />
      <Stack.Screen name="settings/delivery" />
      <Stack.Screen name="settings/account" />
      <Stack.Screen name="fashion/styles" />
      <Stack.Screen name="fashion/categories" />
      <Stack.Screen name="fashion/template" />
      <Stack.Screen name="fashion/orders" />
      <Stack.Screen name="salon/services" />
      <Stack.Screen name="salon/categories" />
      <Stack.Screen name="salon/appointments" />
      <Stack.Screen name="salon/availability" />
      <Stack.Screen name="salon/blocked" />
      <Stack.Screen name="restaurant/settings" />
      <Stack.Screen name="legal/privacy" />
      <Stack.Screen name="legal/terms" />
      <Stack.Screen name="help" />
      <Stack.Screen name="notifications" />
    </Stack>
  );
}
