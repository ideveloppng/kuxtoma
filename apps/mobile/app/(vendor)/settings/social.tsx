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

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const PLATFORMS: { key: string; label: string; placeholder: string; icon: IoniconName; color: string; bg: string }[] = [
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourstore', icon: 'logo-instagram', color: '#E1306C', bg: 'rgba(225,48,108,0.1)' },
  { key: 'tiktok',    label: 'TikTok',    placeholder: 'https://tiktok.com/@yourstore',  icon: 'logo-tiktok',    color: '#010101', bg: 'rgba(1,1,1,0.08)'     },
  { key: 'facebook',  label: 'Facebook',  placeholder: 'https://facebook.com/yourstore', icon: 'logo-facebook',  color: '#1877F2', bg: 'rgba(24,119,242,0.1)' },
  { key: 'twitter',   label: 'X / Twitter', placeholder: 'https://x.com/yourstore',      icon: 'logo-twitter',   color: '#1DA1F2', bg: 'rgba(29,161,242,0.1)' },
  { key: 'youtube',   label: 'YouTube',   placeholder: 'https://youtube.com/@yourstore', icon: 'logo-youtube',   color: '#FF0000', bg: 'rgba(255,0,0,0.1)'    },
];

export default function SocialLinksScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [links, setLinks] = useState<Record<string, string>>({});

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStore(s);
      setLinks(s.socialLinks ?? {});
      setLoading(false);
    }
    init();
  }, [user]);

  async function handleSave() {
    if (!store) return;
    setSaving(true);
    try {
      await updateStore(store.id, { socialLinks: links });
      Toast.show({ type: 'success', text1: 'Social links saved!' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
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
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Social Links</Text>
              </View>
            </View>
          </SafeAreaView>

          {/* ── Light body ── */}
          <View style={{
            flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
            paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 20,
          }}>

            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Platforms
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                {PLATFORMS.map((p, i) => (
                  <View key={p.key} style={{
                    paddingHorizontal: 16, paddingVertical: 14,
                    borderBottomWidth: i < PLATFORMS.length - 1 ? 1 : 0, borderBottomColor: '#F2F2F7',
                  }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: p.bg, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={p.icon} size={16} color={p.color} />
                      </View>
                      <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>{p.label}</Text>
                      {links[p.key] ? (
                        <View style={{ marginLeft: 'auto', backgroundColor: 'rgba(16,185,129,0.1)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                          <Text style={{ color: '#10B981', fontSize: 9, fontWeight: '700' }}>SET</Text>
                        </View>
                      ) : null}
                    </View>
                    <TextInput
                      value={links[p.key] ?? ''}
                      onChangeText={v => setLinks(prev => ({ ...prev, [p.key]: v }))}
                      placeholder={p.placeholder}
                      placeholderTextColor="#C7C7CC"
                      keyboardType="url"
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={{ backgroundColor: '#F2F2F7', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: '#0D0D0D' }}
                    />
                  </View>
                ))}
              </View>
            </View>

            {/* Save */}
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={{ backgroundColor: '#6B6CF4', borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
            >
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{saving ? 'Saving…' : 'Save Social Links'}</Text>
            </TouchableOpacity>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
