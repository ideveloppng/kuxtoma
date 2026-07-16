import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore, uploadImage } from '../../../lib/firestore';
import type { Store } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

function uuid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

function Field({ label, value, onChangeText, placeholder, multiline, keyboardType, autoCapitalize }: {
  label: string; value: string; onChangeText: (v: string) => void;
  placeholder?: string; multiline?: boolean; keyboardType?: any; autoCapitalize?: any;
}) {
  return (
    <View>
      <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#C7C7CC"
        multiline={multiline}
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={autoCapitalize ?? 'sentences'}
        style={{
          backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14,
          paddingVertical: 13, fontSize: 14, color: '#0D0D0D',
          minHeight: multiline ? 80 : undefined, textAlignVertical: multiline ? 'top' : undefined,
        }}
      />
    </View>
  );
}

export default function StoreProfileScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [address, setAddress] = useState('');
  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [bannerUri, setBannerUri] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStore(s);
      setName(s.name ?? '');
      setDescription(s.description ?? '');
      setCategory(s.category ?? '');
      setContactEmail(s.contactEmail ?? '');
      setContactPhone(s.contactPhone ?? '');
      setWhatsappNumber(s.whatsappNumber ?? '');
      setAddress(s.address ?? '');
      setLoading(false);
    }
    init();
  }, [user]);

  async function pickImage(type: 'logo' | 'banner') {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;
    const result = await ImagePicker.launchImageLibraryAsync({
      quality: 0.8,
      aspect: type === 'logo' ? [1, 1] : [3, 1],
    });
    if (!result.canceled) {
      if (type === 'logo') setLogoUri(result.assets[0].uri);
      else setBannerUri(result.assets[0].uri);
    }
  }

  async function handleSave() {
    if (!store || !name.trim()) {
      Toast.show({ type: 'error', text1: 'Store name is required' });
      return;
    }
    setSaving(true);
    try {
      const updates: Partial<Store> = {
        name: name.trim(), description: description.trim(), category: category.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim() || undefined,
        whatsappNumber: whatsappNumber.trim() || undefined,
        address: address.trim() || undefined,
      };
      if (logoUri && !logoUri.startsWith('http')) {
        updates.logoUrl = await uploadImage(logoUri, `stores/${store.id}/logo_${uuid()}.jpg`);
      }
      if (bannerUri && !bannerUri.startsWith('http')) {
        updates.bannerUrl = await uploadImage(bannerUri, `stores/${store.id}/banner_${uuid()}.jpg`);
      }
      await updateStore(store.id, updates);
      Toast.show({ type: 'success', text1: 'Profile updated!' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save profile' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  const logoDisplay   = logoUri ?? store?.logoUrl;
  const bannerDisplay = bannerUri ?? store?.bannerUrl;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">

          {/* ── Dark header ── */}
          <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
            <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
                <TouchableOpacity
                  onPress={() => router.back()}
                  style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
                >
                  <Ionicons name="arrow-back" size={18} color="#fff" />
                </TouchableOpacity>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3, flex: 1 }}>Profile & Store</Text>
                <TouchableOpacity
                  onPress={handleSave}
                  disabled={saving}
                  style={{ backgroundColor: '#6B6CF4', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, opacity: saving ? 0.6 : 1 }}
                >
                  <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{saving ? 'Saving...' : 'Save'}</Text>
                </TouchableOpacity>
              </View>

              {/* Banner */}
              <TouchableOpacity onPress={() => pickImage('banner')} style={{ height: 110, backgroundColor: '#1C1C1E', borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {bannerDisplay ? (
                  <Image source={{ uri: bannerDisplay }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                ) : (
                  <Ionicons name="image-outline" size={28} color="#555" />
                )}
                <View style={{ position: 'absolute', bottom: 10, right: 12, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>Edit Banner</Text>
                </View>
              </TouchableOpacity>

              {/* Logo (overlapping banner bottom) */}
              <View style={{ alignItems: 'center', marginTop: -26, marginBottom: 8 }}>
                <TouchableOpacity
                  onPress={() => pickImage('logo')}
                  style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#2C2C2E', borderWidth: 3, borderColor: '#000', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}
                >
                  {logoDisplay ? (
                    <Image source={{ uri: logoDisplay }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  ) : (
                    <Ionicons name="storefront-outline" size={22} color="#8E8E93" />
                  )}
                </TouchableOpacity>
                <Text style={{ color: '#555', fontSize: 10, marginTop: 4 }}>Tap to change logo</Text>
              </View>
            </View>
          </SafeAreaView>

          {/* ── Light body ── */}
          <View style={{
            flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
            paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 20,
          }}>

            {/* Store info */}
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Store Info
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
                <Field label="Store Name *" value={name} onChangeText={setName} placeholder="Your store name" />
                <Field label="Description" value={description} onChangeText={setDescription} placeholder="Tell customers about your store" multiline />
                <Field label="Category" value={category} onChangeText={setCategory} placeholder="e.g. Fashion, Electronics" />
              </View>
            </View>

            {/* Contact */}
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Contact
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
                <Field label="Contact Email *" value={contactEmail} onChangeText={setContactEmail} placeholder="store@email.com" keyboardType="email-address" autoCapitalize="none" />
                <Field label="Contact Phone" value={contactPhone} onChangeText={setContactPhone} placeholder="08012345678" keyboardType="phone-pad" autoCapitalize="none" />
                <Field label="WhatsApp Number" value={whatsappNumber} onChangeText={setWhatsappNumber} placeholder="08012345678" keyboardType="phone-pad" autoCapitalize="none" />
                <Field label="Address" value={address} onChangeText={setAddress} placeholder="Store address (optional)" />
              </View>
            </View>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
