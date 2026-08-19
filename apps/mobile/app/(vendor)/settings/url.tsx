import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, checkSlugAvailable, updateStore } from '../../../lib/firestore';
import type { Store } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

const WEB_BASE = 'https://kuxtoma.com';

export default function StoreUrlScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [slug, setSlug] = useState('');
  const [checkingSlug, setCheckingSlug] = useState(false);
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [savingSlug, setSavingSlug] = useState(false);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStore(s);
      setSlug(s.slug ?? '');
      setLoading(false);
    }
    init();
  }, [user]);

  async function checkSlug() {
    if (!slug.trim() || !store) return;
    if (slug.trim() === store.slug) { setSlugAvailable(true); return; }
    setCheckingSlug(true);
    try {
      const available = await checkSlugAvailable(slug.trim());
      setSlugAvailable(available);
    } finally { setCheckingSlug(false); }
  }

  async function saveSlug() {
    if (!store || !slug.trim()) return;
    if (slugAvailable === false) { Toast.show({ type: 'error', text1: 'Slug is not available' }); return; }
    setSavingSlug(true);
    try {
      await updateStore(store.id, { slug: slug.trim() });
      setStore(prev => prev ? { ...prev, slug: slug.trim() } : null);
      Toast.show({ type: 'success', text1: 'Store URL saved!' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save URL' });
    } finally { setSavingSlug(false); }
  }

  if (loading) return <Spinner />;

  const plan       = store?.plan ?? 'starter';
  const hasGrowth  = ['growth', 'premium', 'enterprise'].includes(plan);
  const hasPremium = ['premium', 'enterprise'].includes(plan);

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
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Store URL</Text>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 20,
        }}>

          {/* Slug section */}
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
              Store URL
            </Text>
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
              {/* Preview */}
              <View style={{ backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="link-outline" size={14} color="#8E8E93" />
                <Text style={{ fontSize: 12, color: '#8E8E93' }}>{WEB_BASE}/</Text>
                <Text style={{ fontSize: 12, color: '#0D0D0D', fontWeight: '700' }}>{slug || store?.slug || '…'}</Text>
              </View>

              {/* Input */}
              <View>
                <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>Store Slug</Text>
                <TextInput
                  value={slug}
                  onChangeText={v => { setSlug(v.toLowerCase().replace(/[^a-z0-9-]/g, '-')); setSlugAvailable(null); }}
                  placeholder="your-store-slug"
                  placeholderTextColor="#C7C7CC"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={{ backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: '#0D0D0D' }}
                />
              </View>

              {/* Availability pill */}
              {slugAvailable !== null && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons
                    name={slugAvailable ? 'checkmark-circle' : 'close-circle'}
                    size={16}
                    color={slugAvailable ? '#10B981' : '#EF4444'}
                  />
                  <Text style={{ fontSize: 13, fontWeight: '600', color: slugAvailable ? '#10B981' : '#EF4444' }}>
                    {slugAvailable ? 'Available' : 'Not available'}
                  </Text>
                </View>
              )}

              {/* Buttons */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  onPress={checkSlug}
                  disabled={checkingSlug || !slug.trim()}
                  style={{ flex: 1, backgroundColor: '#F2F2F7', borderRadius: 12, paddingVertical: 13, alignItems: 'center', opacity: (!slug.trim() || checkingSlug) ? 0.5 : 1 }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0D0D0D' }}>
                    {checkingSlug ? 'Checking…' : 'Check'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={saveSlug}
                  disabled={savingSlug || !slug.trim() || slugAvailable === false}
                  style={{ flex: 1, backgroundColor: '#6B6CF4', borderRadius: 12, paddingVertical: 13, alignItems: 'center', opacity: (savingSlug || !slug.trim() || slugAvailable === false) ? 0.5 : 1 }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#fff' }}>
                    {savingSlug ? 'Saving…' : 'Save URL'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Subdomain */}
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
              Custom Subdomain
            </Text>
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
              <View style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="globe-outline" size={16} color="#6B6CF4" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>yourstore.kuxtoma.com</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <View style={{ backgroundColor: '#EEF0FF', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                        <Text style={{ color: '#6B6CF4', fontSize: 10, fontWeight: '700' }}>GROWTH+</Text>
                      </View>
                      {hasGrowth && <View style={{ backgroundColor: 'rgba(16,185,129,0.1)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                        <Text style={{ color: '#10B981', fontSize: 10, fontWeight: '700' }}>ACTIVE</Text>
                      </View>}
                    </View>
                  </View>
                </View>
                {hasGrowth ? (
                  <Text style={{ color: '#8E8E93', fontSize: 12, lineHeight: 18 }}>
                    {store?.subdomain ? `Your store: ${store.subdomain}.kuxtoma.com` : 'Contact support to configure your subdomain.'}
                  </Text>
                ) : (
                  <Text style={{ color: '#8E8E93', fontSize: 12, lineHeight: 18 }}>
                    Use your own subdomain on the Growth plan or higher.
                  </Text>
                )}
              </View>
              {!hasGrowth && (
                <TouchableOpacity
                  onPress={() => router.push('/(vendor)/plan')}
                  style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', paddingHorizontal: 16, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Text style={{ color: '#6B6CF4', fontSize: 13, fontWeight: '700' }}>Upgrade to Growth</Text>
                  <Ionicons name="chevron-forward" size={14} color="#6B6CF4" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Custom Domain */}
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
              Custom Domain
            </Text>
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
              <View style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFF7ED', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="shield-checkmark-outline" size={16} color="#F59E0B" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>www.yourstore.com</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <View style={{ backgroundColor: '#FFF7ED', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                        <Text style={{ color: '#F59E0B', fontSize: 10, fontWeight: '700' }}>PREMIUM+</Text>
                      </View>
                      {hasPremium && store?.customDomainStatus && (
                        <View style={{ backgroundColor: store.customDomainStatus === 'active' ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                          <Text style={{ color: store.customDomainStatus === 'active' ? '#10B981' : '#F59E0B', fontSize: 10, fontWeight: '700' }}>
                            {store.customDomainStatus.toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
                {hasPremium ? (
                  <Text style={{ color: '#8E8E93', fontSize: 12, lineHeight: 18 }}>
                    {store?.customDomain ?? 'No custom domain configured. Contact support to set one up.'}
                  </Text>
                ) : (
                  <Text style={{ color: '#8E8E93', fontSize: 12, lineHeight: 18 }}>
                    Connect your own domain on the Premium plan or higher.
                  </Text>
                )}
              </View>
              {!hasPremium && (
                <TouchableOpacity
                  onPress={() => router.push('/(vendor)/plan')}
                  style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', paddingHorizontal: 16, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Text style={{ color: '#F59E0B', fontSize: 13, fontWeight: '700' }}>Upgrade to Premium</Text>
                  <Ionicons name="chevron-forward" size={14} color="#F59E0B" />
                </TouchableOpacity>
              )}
            </View>
          </View>

        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
