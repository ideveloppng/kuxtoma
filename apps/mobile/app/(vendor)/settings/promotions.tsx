import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../lib/firestore';
import type { Store } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

const COLORS: { key: Store['announcementColor']; label: string; hex: string }[] = [
  { key: 'black', label: 'Black',  hex: '#0D0D0D' },
  { key: 'red',   label: 'Red',    hex: '#DC2626' },
  { key: 'green', label: 'Green',  hex: '#16A34A' },
  { key: 'amber', label: 'Amber',  hex: '#F59E0B' },
  { key: 'blue',  label: 'Blue',   hex: '#2563EB' },
];

export default function PromotionsScreen() {
  const { user } = useAuth();
  const router = useRouter();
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
      Toast.show({ type: 'success', text1: 'Promotions saved!' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  const currentColorHex = COLORS.find(c => c.key === announcementColor)?.hex ?? '#0D0D0D';

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">

        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Promotions</Text>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 20,
        }}>

          {/* Announcement bar */}
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
              Announcement Bar
            </Text>
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 16 }}>
              <Text style={{ color: '#8E8E93', fontSize: 12, lineHeight: 18 }}>
                Shows a banner at the top of your storefront. Leave empty to hide it.
              </Text>

              {/* Text input */}
              <View>
                <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>Announcement Text</Text>
                <TextInput
                  value={announcementText}
                  onChangeText={setAnnouncementText}
                  placeholder="e.g. Free shipping on orders over ₦10,000!"
                  placeholderTextColor="#C7C7CC"
                  multiline
                  style={{
                    backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14,
                    paddingVertical: 13, fontSize: 14, color: '#0D0D0D', minHeight: 72, textAlignVertical: 'top',
                  }}
                />
              </View>

              {/* Color picker */}
              <View>
                <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 10 }}>Bar Colour</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {COLORS.map(c => (
                    <TouchableOpacity
                      key={c.key as string}
                      onPress={() => setAnnouncementColor(c.key)}
                      style={{ alignItems: 'center', gap: 5 }}
                    >
                      <View style={{
                        width: 38, height: 38, borderRadius: 19,
                        backgroundColor: c.hex,
                        borderWidth: announcementColor === c.key ? 3 : 0,
                        borderColor: '#6B6CF4',
                        shadowColor: announcementColor === c.key ? '#6B6CF4' : 'transparent',
                        shadowOpacity: 0.4, shadowRadius: 6, elevation: 4,
                      }} />
                      <Text style={{ color: '#8E8E93', fontSize: 9, fontWeight: '600' }}>{c.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Preview */}
              {announcementText.trim() ? (
                <View style={{ borderRadius: 10, backgroundColor: currentColorHex, paddingHorizontal: 14, paddingVertical: 10 }}>
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600', textAlign: 'center' }}>
                    {announcementText}
                  </Text>
                </View>
              ) : (
                <View style={{ borderRadius: 10, backgroundColor: '#F2F2F7', paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#E5E5E5', borderStyle: 'dashed' }}>
                  <Text style={{ color: '#C7C7CC', fontSize: 12, textAlign: 'center' }}>Preview will appear here</Text>
                </View>
              )}
            </View>
          </View>

          {/* Save */}
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={{ backgroundColor: '#6B6CF4', borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
          >
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{saving ? 'Saving…' : 'Save Promotions'}</Text>
          </TouchableOpacity>

        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
