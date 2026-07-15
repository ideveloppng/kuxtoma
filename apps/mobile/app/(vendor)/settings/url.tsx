import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, checkSlugAvailable, updateStore } from '../../../lib/firestore';
import type { Store } from '@kuxtoma/core';
import { Card, Button, Input, Spinner, Badge } from '../../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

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
    } finally {
      setCheckingSlug(false);
    }
  }

  async function saveSlug() {
    if (!store || !slug.trim()) return;
    if (slugAvailable === false) {
      Toast.show({ type: 'error', text1: 'Slug is not available' });
      return;
    }
    setSavingSlug(true);
    try {
      await updateStore(store.id, { slug: slug.trim() });
      setStore(prev => prev ? { ...prev, slug: slug.trim() } : null);
      Toast.show({ type: 'success', text1: 'Store URL saved' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save URL' });
    } finally {
      setSavingSlug(false);
    }
  }

  const plan = store?.plan ?? 'starter';
  const hasGrowth = ['growth', 'premium', 'enterprise'].includes(plan);
  const hasPremium = ['premium', 'enterprise'].includes(plan);

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
        {/* Store slug */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Store URL</Text>
          <Text className="text-[11px] text-[#737373] mb-2">
            Your store is accessible at:{' '}
            <Text className="font-bold text-[#0A0A0A]">{WEB_BASE}/{slug || store?.slug || '...'}</Text>
          </Text>
          <Input
            label="Store Slug"
            value={slug}
            onChangeText={v => { setSlug(v.toLowerCase().replace(/[^a-z0-9-]/g, '-')); setSlugAvailable(null); }}
            placeholder="your-store-slug"
            autoCapitalize="none"
          />
          {slugAvailable !== null && (
            <View className="mt-1">
              <Badge variant={slugAvailable ? 'success' : 'error'}>
                {slugAvailable ? 'Available' : 'Not available'}
              </Badge>
            </View>
          )}
          <View className="mt-3 gap-2">
            <TouchableOpacity
              onPress={checkSlug}
              disabled={checkingSlug || !slug.trim()}
              className="border border-[#E5E5E5] py-2.5 items-center"
            >
              <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
                {checkingSlug ? 'Checking...' : 'Check Availability'}
              </Text>
            </TouchableOpacity>
            <Button onPress={saveSlug} loading={savingSlug} disabled={!slug.trim() || slugAvailable === false}>
              Save URL
            </Button>
          </View>
        </Card>

        {/* Subdomain (Growth+) */}
        <Card className="overflow-hidden">
          <View className="p-4">
            <View className="flex-row items-center gap-2 mb-1">
              <Text className="text-sm font-bold text-[#0A0A0A]">Custom Subdomain</Text>
              <Badge variant="info">Growth+</Badge>
            </View>
            <Text className="text-[11px] text-[#737373]">
              {hasGrowth
                ? `Your store is at: ${store?.subdomain ? `${store.subdomain}.kuxtoma.com` : 'Not configured — contact support'}`
                : 'Use your own subdomain like yourstore.kuxtoma.com'}
            </Text>
          </View>
          {!hasGrowth && (
            <View className="border-t border-[#E5E5E5] px-4 py-3">
              <TouchableOpacity onPress={() => router.push('/(vendor)/plan')}>
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#6B6CF4]">Upgrade to Growth</Text>
              </TouchableOpacity>
            </View>
          )}
        </Card>

        {/* Custom domain (Premium+) */}
        <Card className="overflow-hidden">
          <View className="p-4">
            <View className="flex-row items-center gap-2 mb-1">
              <Text className="text-sm font-bold text-[#0A0A0A]">Custom Domain</Text>
              <Badge variant="warning">Premium+</Badge>
            </View>
            {hasPremium ? (
              <>
                {store?.customDomain ? (
                  <>
                    <Text className="text-sm font-bold text-[#0A0A0A]">{store.customDomain}</Text>
                    <Badge variant={
                      store.customDomainStatus === 'active' ? 'success'
                        : store.customDomainStatus === 'failed' ? 'error'
                        : 'warning'
                    } className="mt-1">
                      {store.customDomainStatus ?? 'pending'}
                    </Badge>
                  </>
                ) : (
                  <Text className="text-[11px] text-[#737373]">No custom domain configured. Contact support to set one up.</Text>
                )}
              </>
            ) : (
              <Text className="text-[11px] text-[#737373]">Connect your own domain like www.yourstore.com</Text>
            )}
          </View>
          {!hasPremium && (
            <View className="border-t border-[#E5E5E5] px-4 py-3">
              <TouchableOpacity onPress={() => router.push('/(vendor)/plan')}>
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#6B6CF4]">Upgrade to Premium</Text>
              </TouchableOpacity>
            </View>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
