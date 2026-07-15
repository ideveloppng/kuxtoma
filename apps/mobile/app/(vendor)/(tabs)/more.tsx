import { View, Text, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { Card, SectionHeader } from '../../../components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface MenuItem {
  label: string;
  icon: IoniconsName;
  route: string;
}

const SECTIONS: { title: string; items: MenuItem[] }[] = [
  {
    title: 'Store',
    items: [
      { label: 'Categories', icon: 'grid-outline', route: '/(vendor)/categories' },
      { label: 'Discounts', icon: 'pricetag-outline', route: '/(vendor)/discounts' },
      { label: 'Customers', icon: 'people-outline', route: '/(vendor)/customers' },
      { label: 'Reviews', icon: 'star-outline', route: '/(vendor)/reviews' },
      { label: 'Returns', icon: 'return-down-back-outline', route: '/(vendor)/returns' },
    ],
  },
  {
    title: 'Growth',
    items: [
      { label: 'Analytics', icon: 'bar-chart-outline', route: '/(vendor)/analytics' },
      { label: 'Referrals', icon: 'share-social-outline', route: '/(vendor)/referrals' },
      { label: 'Plan & Billing', icon: 'card-outline', route: '/(vendor)/plan' },
    ],
  },
  {
    title: 'Settings',
    items: [
      { label: 'Settings', icon: 'settings-outline', route: '/(vendor)/settings/index' },
    ],
  },
];

export default function MoreScreen() {
  const router = useRouter();
  const { signOut } = useAuth();

  async function handleSignOut() {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  }

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        {SECTIONS.map(section => (
          <View key={section.title}>
            <SectionHeader title={section.title} />
            <Card>
              {section.items.map((item, i) => (
                <TouchableOpacity
                  key={item.label}
                  onPress={() => router.push(item.route as any)}
                  className={`flex-row items-center px-4 py-3.5 ${i < section.items.length - 1 ? 'border-b border-[#F0F0F0]' : ''}`}
                >
                  <View className="w-8 h-8 bg-[#F5F5F5] items-center justify-center mr-3">
                    <Ionicons name={item.icon} size={18} color="#0A0A0A" />
                  </View>
                  <Text className="flex-1 text-sm font-bold text-[#0A0A0A]">{item.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color="#AAAAAA" />
                </TouchableOpacity>
              ))}
            </Card>
          </View>
        ))}

        {/* Sign out */}
        <Card>
          <TouchableOpacity
            onPress={handleSignOut}
            className="flex-row items-center px-4 py-3.5"
          >
            <View className="w-8 h-8 bg-red-50 items-center justify-center mr-3">
              <Ionicons name="log-out-outline" size={18} color="#ef4444" />
            </View>
            <Text className="flex-1 text-sm font-bold text-red-500">Sign Out</Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
