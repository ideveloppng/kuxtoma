import { View, Text, TouchableOpacity } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_CONFIG: Record<string, { label: string; icon: IoniconName }> = {
  index:     { label: 'Home',      icon: 'home' },
  orders:    { label: 'Orders',    icon: 'receipt-outline' },
  products:  { label: 'Products',  icon: 'cube-outline' },
  analytics: { label: 'Analytics', icon: 'bar-chart-outline' },
  more:      { label: 'More',      icon: 'grid-outline' },
};

function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 20,
        right: 20,
        bottom: 16 + insets.bottom,
        height: 68,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.94)',
        borderRadius: 34,
        borderWidth: 1,
        borderColor: 'rgba(200, 200, 200, 0.4)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.13,
        shadowRadius: 24,
        elevation: 14,
      }}
    >
      {state.routes.map((route, index) => {
        const focused  = state.index === index;
        const isCenter = index === 2;
        const cfg      = TAB_CONFIG[route.name] ?? { label: route.name, icon: 'home' as IoniconName };
        const color    = focused ? '#6B6CF4' : '#8E8E93';

        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
        };

        if (isCenter) {
          return (
            <TouchableOpacity
              key={route.key}
              onPress={onPress}
              activeOpacity={0.85}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{
                width: 52, height: 52, borderRadius: 26,
                backgroundColor: focused ? '#5A5BE0' : '#6B6CF4',
                alignItems: 'center', justifyContent: 'center',
                shadowColor: '#6B6CF4',
                shadowOffset: { width: 0, height: 5 },
                shadowOpacity: 0.4,
                shadowRadius: 10,
                elevation: 10,
              }}>
                <Ionicons name={cfg.icon} size={22} color="#fff" />
              </View>
            </TouchableOpacity>
          );
        }

        return (
          <TouchableOpacity
            key={route.key}
            onPress={onPress}
            activeOpacity={0.7}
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
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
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
