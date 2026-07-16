import '../global.css';
import { useEffect, useRef } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import * as Notifications from 'expo-notifications';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { registerForPushNotifications } from '../lib/notifications';

function RootNavigator() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const notifListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  // Register push token once the vendor is signed in
  useEffect(() => {
    if (user && profile?.role === 'vendor') {
      registerForPushNotifications(user.uid).catch(() => {});
    }
  }, [user?.uid, profile?.role]);

  // Foreground notification listener
  useEffect(() => {
    notifListener.current = Notifications.addNotificationReceivedListener(() => {
      // Toast is shown automatically via setNotificationHandler above
    });
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, string> | undefined;
      if (data?.route) router.push(data.route as any);
    });
    return () => {
      notifListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    const inAuth = segments[0] === '(auth)';
    const inOnboarding = segments[0] === 'onboarding';
    if (!user) {
      if (!inAuth && !inOnboarding) router.replace('/(auth)/login');
    } else if (profile) {
      if (profile.role === 'influencer') {
        if (segments[0] !== '(partner)') router.replace('/(partner)/(tabs)/');
      } else {
        if (segments[0] !== '(vendor)') router.replace('/(vendor)/(tabs)/');
      }
    }
  }, [user, profile, loading]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(vendor)" />
      <Stack.Screen name="(partner)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <RootNavigator />
          <Toast />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
