import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function PartnerTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#0A0A0A',
        tabBarInactiveTintColor: '#AAAAAA',
        tabBarStyle: { borderTopWidth: 1, borderTopColor: '#E5E5E5', backgroundColor: '#fff' },
        tabBarLabelStyle: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
        headerStyle: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E5E5' },
        headerTitleStyle: { fontSize: 13, fontWeight: '700', letterSpacing: -0.3 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="commissions"
        options={{
          title: 'Commissions',
          tabBarLabel: 'Commissions',
          tabBarIcon: ({ color, size }) => <Ionicons name="cash-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarLabel: 'More',
          tabBarIcon: ({ color, size }) => <Ionicons name="menu-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
