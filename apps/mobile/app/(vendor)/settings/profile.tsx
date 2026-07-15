import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore, uploadImage } from '../../../lib/firestore';
import type { Store } from '@kuxtoma/core';
import { Card, Button, Input, Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

function uuid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

export default function StoreProfileScreen() {
  const { user } = useAuth();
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
        name: name.trim(),
        description: description.trim(),
        category: category.trim(),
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
      Toast.show({ type: 'success', text1: 'Profile updated' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save profile' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  const logoDisplay = logoUri ?? store?.logoUrl;
  const bannerDisplay = bannerUri ?? store?.bannerUrl;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
        {/* Banner */}
        <TouchableOpacity onPress={() => pickImage('banner')} className="h-28 bg-[#F0F0F0] items-center justify-center overflow-hidden">
          {bannerDisplay ? (
            <Image source={{ uri: bannerDisplay }} className="w-full h-full" resizeMode="cover" />
          ) : (
            <Ionicons name="image-outline" size={32} color="#AAAAAA" />
          )}
          <View className="absolute bottom-2 right-2 bg-black/60 px-2 py-1">
            <Text className="text-[9px] font-bold uppercase tracking-widest text-white">Edit Banner</Text>
          </View>
        </TouchableOpacity>

        {/* Logo */}
        <View className="items-center -mt-8 mb-2">
          <TouchableOpacity onPress={() => pickImage('logo')} className="w-16 h-16 bg-[#F0F0F0] border-4 border-white items-center justify-center overflow-hidden">
            {logoDisplay ? (
              <Image source={{ uri: logoDisplay }} className="w-full h-full" resizeMode="cover" />
            ) : (
              <Ionicons name="storefront-outline" size={24} color="#AAAAAA" />
            )}
          </TouchableOpacity>
          <Text className="text-[10px] text-[#737373] mt-1">Tap to change logo</Text>
        </View>

        <Card className="p-4 gap-3">
          <Input label="Store Name *" value={name} onChangeText={setName} placeholder="Your store name" />
          <Input label="Description" value={description} onChangeText={setDescription} placeholder="Tell customers about your store" multiline numberOfLines={3} />
          <Input label="Category" value={category} onChangeText={setCategory} placeholder="e.g. Fashion, Electronics" />
        </Card>

        <Card className="p-4 gap-3">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Contact</Text>
          <Input label="Contact Email *" value={contactEmail} onChangeText={setContactEmail} keyboardType="email-address" placeholder="store@email.com" />
          <Input label="Contact Phone" value={contactPhone} onChangeText={setContactPhone} keyboardType="phone-pad" placeholder="08012345678" />
          <Input label="WhatsApp Number" value={whatsappNumber} onChangeText={setWhatsappNumber} keyboardType="phone-pad" placeholder="08012345678" />
          <Input label="Address" value={address} onChangeText={setAddress} placeholder="Store address (optional)" />
        </Card>

        <Button onPress={handleSave} loading={saving}>Save Profile</Button>
      </ScrollView>
    </SafeAreaView>
  );
}
