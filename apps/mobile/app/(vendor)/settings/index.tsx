import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Card, SectionHeader } from '../../../components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface SettingsItem {
  label: string;
  description: string;
  icon: IoniconsName;
  route: string;
}

const SECTIONS: { title: string; items: SettingsItem[] }[] = [
  {
    title: 'Store',
    items: [
      { label: 'Store Profile', description: 'Name, logo, banner, description', icon: 'storefront-outline', route: '/(vendor)/settings/profile' },
      { label: 'Social Links', description: 'Instagram, TikTok, Facebook & more', icon: 'share-social-outline', route: '/(vendor)/settings/social' },
      { label: 'Store URL & Domain', description: 'Slug, subdomain, custom domain', icon: 'link-outline', route: '/(vendor)/settings/url' },
      { label: 'Promotions', description: 'Announcement bar, promo banners', icon: 'megaphone-outline', route: '/(vendor)/settings/promotions' },
      { label: 'Sections', description: 'Customize storefront layout', icon: 'grid-outline', route: '/(vendor)/settings/sections' },
    ],
  },
  {
    title: 'Business',
    items: [
      { label: 'Payment Settings', description: 'Bank transfer, Paystack', icon: 'card-outline', route: '/(vendor)/settings/payment' },
      { label: 'Delivery Zones', description: 'Shipping fees and free delivery', icon: 'bicycle-outline', route: '/(vendor)/settings/delivery' },
    ],
  },
];

export default function SettingsIndexScreen() {
  const router = useRouter();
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
                  className={`flex-row items-center px-4 py-4 ${i < section.items.length - 1 ? 'border-b border-[#F0F0F0]' : ''}`}
                >
                  <View className="w-9 h-9 bg-[#F5F5F5] items-center justify-center mr-3">
                    <Ionicons name={item.icon} size={18} color="#0A0A0A" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-[#0A0A0A]">{item.label}</Text>
                    <Text className="text-[11px] text-[#737373] mt-0.5">{item.description}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#AAAAAA" />
                </TouchableOpacity>
              ))}
            </Card>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
