import { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Tabs, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId } from '../../../lib/firestore';
import type { StoreType } from '@kuxtoma/core';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const MIDDLE_TAB: Record<StoreType, { label: string; icon: IoniconName }> = {
  storefront: { label: 'Products',     icon: 'cube-outline' },
  restaurant: { label: 'Menu',         icon: 'restaurant-outline' },
  fashion:    { label: 'Styles',       icon: 'color-palette-outline' },
  salon:      { label: 'Services',     icon: 'cut-outline' },
};

const BASE_CONFIG: Record<string, { label: string; icon: IoniconName }> = {
  index:     { label: 'Home',      icon: 'home' },
  orders:    { label: 'Orders',    icon: 'receipt-outline' },
  analytics: { label: 'Analytics', icon: 'bar-chart-outline' },
  more:      { label: 'More',      icon: 'grid-outline' },
};

function FloatingTabBar({ state, descriptors, navigation, storeType }: BottomTabBarProps & { storeType: StoreType }) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute', left: 20, right: 20,
        bottom: 16 + insets.bottom, height: 68,
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.94)',
        borderRadius: 34, borderWidth: 1,
        borderColor: 'rgba(200, 200, 200, 0.4)',
        shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.13, shadowRadius: 24, elevation: 14,
      }}
    >
      {state.routes.map((route, index) => {
        const focused  = state.index === index;
        const isCenter = index === 2;
        const cfg = route.name === 'products'
          ? MIDDLE_TAB[storeType]
          : (BASE_CONFIG[route.name] ?? { label: route.name, icon: 'home' as IoniconName });
        const color = focused ? '#6B6CF4' : '#8E8E93';

        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
        };

        if (isCenter) {
          return (
            <TouchableOpacity key={route.key} onPress={onPress} activeOpacity={0.85}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 }}
            >
              <View style={{
                width: 46, height: 46, borderRadius: 23,
                backgroundColor: focused ? '#5A5BE0' : '#6B6CF4',
                alignItems: 'center', justifyContent: 'center',
                shadowColor: '#6B6CF4', shadowOffset: { width: 0, height: 5 },
                shadowOpacity: 0.4, shadowRadius: 10, elevation: 10,
              }}>
                <Ionicons name={cfg.icon} size={22} color="#fff" />
              </View>
              <Text style={{ fontSize: 10, fontWeight: '600', color }}>{cfg.label}</Text>
            </TouchableOpacity>
          );
        }

        return (
          <TouchableOpacity key={route.key} onPress={onPress} activeOpacity={0.7}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 }}
          >
            <Ionicons name={cfg.icon} size={22} color={color} />
            <Text style={{ fontSize: 10, fontWeight: '600', color }}>{cfg.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function VendorTabsLayout() {
  const { user } = useAuth();
  const [storeType, setStoreType] = useState<StoreType>('storefront');

  useFocusEffect(useCallback(() => {
    if (user) {
      getStoreByVendorId(user.uid).then(s => {
        if (s?.storeType) setStoreType(s.storeType);
      });
    }
  }, [user]));

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} storeType={storeType} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index"     options={{ title: 'Home' }} />
      <Tabs.Screen name="orders"    options={{ title: 'Orders' }} />
      <Tabs.Screen name="products"  options={{ title: 'Products' }} />
      <Tabs.Screen name="analytics" options={{ title: 'Analytics' }} />
      <Tabs.Screen name="more"      options={{ title: 'More' }} />
    </Tabs>
  );
}
