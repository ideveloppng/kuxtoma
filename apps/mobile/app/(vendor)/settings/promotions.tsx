import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../lib/firestore';
import type { Store } from '@kuxtoma/core';
import { Card, Button, Input, Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

const COLORS = [
  { key: 'black', label: 'Black', bg: 'bg-[#0A0A0A]' },
  { key: 'red', label: 'Red', bg: 'bg-red-600' },
  { key: 'green', label: 'Green', bg: 'bg-green-600' },
  { key: 'amber', label: 'Amber', bg: 'bg-amber-500' },
  { key: 'blue', label: 'Blue', bg: 'bg-blue-600' },
] as const;

export default function PromotionsScreen() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [announcementText, setAnnouncementText] = useState('');
  const [announcementColor, setAnnouncementColor] = useState<Store['announcementColor']>('black');

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStore(s);
      setAnnouncementText(s.announcementText ?? '');
      setAnnouncementColor(s.announcementColor ?? 'black');
      setLoading(false);
    }
    init();
  }, [user]);

  async function handleSave() {
    if (!store) return;
    setSaving(true);
    try {
      await updateStore(store.id, {
        announcementText: announcementText.trim() || undefined,
        announcementColor,
      });
      Toast.show({ type: 'success', text1: 'Promotions saved' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
        {/* Announcement bar */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Announcement Bar</Text>
          <Text className="text-[11px] text-[#737373] mb-3">
            Show a banner at the top of your storefront. Leave empty to hide.
          </Text>
          <Input
            label="Announcement Text"
            value={announcementText}
            onChangeText={setAnnouncementText}
            placeholder="e.g. Free shipping on orders over ₦10,000!"
            multiline
          />
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mt-4 mb-2">Bar Color</Text>
          <View className="flex-row gap-2 flex-wrap">
            {COLORS.map(c => (
              <TouchableOpacity
                key={c.key}
                onPress={() => setAnnouncementColor(c.key)}
                className={`px-3 py-2 flex-row items-center gap-2 border ${announcementColor === c.key ? 'border-[#0A0A0A]' : 'border-[#E5E5E5]'}`}
              >
                <View className={`w-3 h-3 rounded-full ${c.bg}`} />
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">{c.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {announcementText.trim() && (
            <View className={`mt-4 px-4 py-2.5 ${COLORS.find(c => c.key === announcementColor)?.bg ?? 'bg-[#0A0A0A]'}`}>
              <Text className="text-[11px] font-bold text-white text-center">{announcementText}</Text>
            </View>
          )}
        </Card>

        <Button onPress={handleSave} loading={saving}>Save Promotions</Button>
      </ScrollView>
    </SafeAreaView>
  );
}
