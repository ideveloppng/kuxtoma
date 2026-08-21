import { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Image, TextInput,
  KeyboardAvoidingView, Platform, Modal, FlatList, Pressable, Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, createStore, updateStore, uploadImage,
  getProductsForStore, getFashionStyles, getSalonServices,
} from '../../../lib/firestore';
import type { Store, StoreType, StoreSection } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

function uuid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

function buildDefaultSections(storeType: StoreType): StoreSection[] {
  if (storeType === 'fashion') {
    return [
      { id: uuid(), title: 'Featured Styles',  type: 'featured_styles',  limit: 8 },
      { id: uuid(), title: 'New Styles',        type: 'new_styles',        limit: 8 },
      { id: uuid(), title: 'On Sale',           type: 'on_sale_styles',    limit: 8 },
    ];
  }
  if (storeType === 'salon') {
    return [
      { id: uuid(), title: 'Featured Services', type: 'featured_services', limit: 8 },
      { id: uuid(), title: 'New Services',       type: 'new_services',      limit: 8 },
      { id: uuid(), title: 'On Sale',            type: 'on_sale_services',  limit: 8 },
    ];
  }
  return [
    { id: uuid(), title: 'New Arrivals',      type: 'new_arrivals',  limit: 8 },
    { id: uuid(), title: 'Featured Products', type: 'featured',      limit: 8 },
    { id: uuid(), title: 'On Sale',           type: 'on_sale',       limit: 8 },
    { id: uuid(), title: 'Best Sellers',      type: 'best_sellers',  limit: 8 },
  ];
}

const CATEGORIES = [
  'Fashion & Apparel', 'Electronics', 'Food & Beverages', 'Health & Beauty',
  'Home & Garden', 'Sports & Outdoors', 'Books & Education', 'Arts & Crafts', 'Other',
];

const STORE_TYPES: { value: StoreType; label: string; desc: string }[] = [
  { value: 'storefront', label: 'Online Store',      desc: 'Sell products with a full online storefront' },
  { value: 'fashion',    label: 'Fashion Designer',  desc: 'Custom orders, measurements & fabric catalog' },
  { value: 'salon',      label: 'Salon / Spa',       desc: 'Book appointments, services & availability' },
];

const STORE_TYPE_META: Record<StoreType, { label: string; noun: string }> = {
  storefront: { label: 'Online Store', noun: 'product' },
  fashion: { label: 'Fashion Designer', noun: 'style' },
  salon: { label: 'Salon / Spa', noun: 'service' },
};

async function countStoreTypeItems(storeId: string, storeType: StoreType): Promise<number> {
  if (storeType === 'fashion') return (await getFashionStyles(storeId)).length;
  if (storeType === 'salon') return (await getSalonServices(storeId)).length;
  return (await getProductsForStore(storeId)).length;
}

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

function SectionHeader({ children }: { children: string }) {
  return (
    <Text style={{
      color: '#8E8E93', fontSize: 11, fontWeight: '700',
      letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4,
    }}>
      {children}
    </Text>
  );
}

export default function StoreProfileScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingType, setChangingType] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  const [storeType, setStoreType] = useState<StoreType>('storefront');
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
      if (s) {
        setStore(s);
        setStoreType(s.storeType ?? 'storefront');
        setName(s.name ?? '');
        setDescription(s.description ?? '');
        setCategory(s.category ?? '');
        setContactEmail(s.contactEmail ?? '');
        setContactPhone(s.contactPhone ?? '');
        setWhatsappNumber(s.whatsappNumber ?? '');
        setAddress(s.address ?? '');
      }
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
    if (!name.trim()) { Toast.show({ type: 'error', text1: 'Store name is required' }); return; }
    if (!category) { Toast.show({ type: 'error', text1: 'Category is required' }); return; }
    if (!contactEmail.trim()) { Toast.show({ type: 'error', text1: 'Contact email is required' }); return; }

    setSaving(true);
    try {
      let logoUrl: string | undefined;
      let bannerUrl: string | undefined;
      const storageId = store?.id ?? uuid();

      if (logoUri && !logoUri.startsWith('http')) {
        logoUrl = await uploadImage(logoUri, `stores/${storageId}/logo_${uuid()}.jpg`);
      }
      if (bannerUri && !bannerUri.startsWith('http')) {
        bannerUrl = await uploadImage(bannerUri, `stores/${storageId}/banner_${uuid()}.jpg`);
      }

      if (!store) {
        // First-time setup — create the store
        const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        await createStore({
          vendorId: user!.uid,
          name: name.trim(),
          slug,
          storeType,
          description: description.trim(),
          category,
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim() || undefined,
          whatsappNumber: whatsappNumber.trim() || undefined,
          address: address.trim() || undefined,
          logoUrl: logoUrl ?? undefined,
          bannerUrl: bannerUrl ?? undefined,
          status: 'approved',
          plan: 'starter',
          isActive: true,
          sections: buildDefaultSections(storeType),
        } as any);
        Toast.show({ type: 'success', text1: 'Store created! Welcome to Kuxtoma.' });
        router.back();
      } else {
        // Existing store — update
        const updates: Partial<Store> = {
          name: name.trim(), description: description.trim(), category,
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim() || undefined,
          whatsappNumber: whatsappNumber.trim() || undefined,
          address: address.trim() || undefined,
        };
        if (logoUrl) updates.logoUrl = logoUrl;
        if (bannerUrl) updates.bannerUrl = bannerUrl;
        await updateStore(store.id, updates);
        Toast.show({ type: 'success', text1: 'Profile updated!' });
      }
    } catch {
      Toast.show({ type: 'error', text1: store ? 'Failed to save profile' : 'Failed to create store' });
    } finally {
      setSaving(false);
    }
  }

  async function confirmChangeStoreType(newType: StoreType) {
    if (!store || newType === store.storeType) { setStoreType(newType); return; }

    const oldType = store.storeType ?? 'storefront';
    const oldMeta = STORE_TYPE_META[oldType];
    const newMeta = STORE_TYPE_META[newType];

    setChangingType(true);
    let count = 0;
    try {
      count = await countStoreTypeItems(store.id, oldType);
    } catch {
      // fall back to the generic message below
    }
    setChangingType(false);

    const message = count > 0
      ? `You have ${count} ${oldMeta.noun}${count === 1 ? '' : 's'} in your "${oldMeta.label}" store. Switching to "${newMeta.label}" will hide them from your dashboard and storefront — they won't be deleted, and switching back to "${oldMeta.label}" will bring them back.`
      : `This changes your dashboard sections and storefront layout.`;

    Alert.alert(
      `Switch to ${newMeta.label}?`,
      message,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Continue', style: 'destructive', onPress: () => applyStoreTypeChange(newType) },
      ],
    );
  }

  async function applyStoreTypeChange(newType: StoreType) {
    if (!store) return;
    setChangingType(true);
    try {
      const sections = buildDefaultSections(newType);
      await updateStore(store.id, { storeType: newType, sections });
      setStore((prev) => prev ? { ...prev, storeType: newType, sections } : null);
      setStoreType(newType);
      Toast.show({ type: 'success', text1: `Store type changed to ${STORE_TYPE_META[newType].label}` });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to change store type' });
    } finally {
      setChangingType(false);
    }
  }

  if (loading) return <Spinner />;

  const isFirstSetup = !store;
  const logoDisplay   = logoUri ?? store?.logoUrl;
  const bannerDisplay = bannerUri ?? store?.bannerUrl;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {/* Category picker modal */}
      <Modal visible={showCategoryModal} transparent animationType="slide" onRequestClose={() => setShowCategoryModal(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={() => setShowCategoryModal(false)} />
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 40 }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: '#0D0D0D' }}>Select Category</Text>
            <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
              <Ionicons name="close" size={22} color="#737373" />
            </TouchableOpacity>
          </View>
          <FlatList
            data={CATEGORIES}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => { setCategory(item); setShowCategoryModal(false); }}
                style={{
                  flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                  paddingHorizontal: 20, paddingVertical: 16,
                  borderBottomWidth: 1, borderBottomColor: '#F2F2F7',
                }}
              >
                <Text style={{ fontSize: 15, color: '#0D0D0D', fontWeight: category === item ? '700' : '400' }}>{item}</Text>
                {category === item && <Ionicons name="checkmark" size={18} color="#6B6CF4" />}
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>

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
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3, flex: 1 }}>
                  {isFirstSetup ? 'Set Up Your Store' : 'Profile & Store'}
                </Text>
                <TouchableOpacity
                  onPress={handleSave}
                  disabled={saving}
                  style={{ backgroundColor: '#6B6CF4', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, opacity: saving ? 0.6 : 1 }}
                >
                  <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>
                    {saving ? 'Saving...' : isFirstSetup ? 'Create' : 'Save'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Banner */}
              <TouchableOpacity onPress={() => pickImage('banner')} style={{ height: 110, backgroundColor: '#1C1C1E', borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {bannerDisplay
                  ? <Image source={{ uri: bannerDisplay }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  : <Ionicons name="image-outline" size={28} color="#555" />
                }
                <View style={{ position: 'absolute', bottom: 10, right: 12, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>Edit Banner</Text>
                </View>
              </TouchableOpacity>

              {/* Logo */}
              <View style={{ alignItems: 'center', marginTop: -26, marginBottom: 8 }}>
                <TouchableOpacity
                  onPress={() => pickImage('logo')}
                  style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#2C2C2E', borderWidth: 3, borderColor: '#000', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}
                >
                  {logoDisplay
                    ? <Image source={{ uri: logoDisplay }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                    : <Ionicons name="storefront-outline" size={22} color="#8E8E93" />
                  }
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

            {/* Business Type */}
            <View>
              <SectionHeader>Business Type</SectionHeader>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 10 }}>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginBottom: 4 }}>
                  {isFirstSetup
                    ? 'Choose the type that best describes your business.'
                    : "Picked the wrong type by mistake? You can change it — existing data for your current type is kept, not deleted."}
                </Text>
                {STORE_TYPES.map((t) => {
                  const active = storeType === t.value;
                  return (
                    <TouchableOpacity
                      key={t.value}
                      disabled={changingType}
                      onPress={() => isFirstSetup ? setStoreType(t.value) : confirmChangeStoreType(t.value)}
                      style={{
                        padding: 16, borderRadius: 14, borderWidth: 2,
                        borderColor: active ? '#0D0D0D' : '#E5E5EA',
                        backgroundColor: active ? '#0D0D0D' : '#F8F8F8',
                        opacity: changingType ? 0.5 : 1,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: active ? '#fff' : '#0D0D0D', marginBottom: 3 }}>
                        {t.label}
                      </Text>
                      <Text style={{ fontSize: 12, color: active ? 'rgba(255,255,255,0.6)' : '#8E8E93' }}>
                        {t.desc}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Store Info */}
            <View>
              <SectionHeader>Store Info</SectionHeader>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
                <Field label="Store Name *" value={name} onChangeText={setName} placeholder="Your store name" />
                <Field label="Description" value={description} onChangeText={setDescription} placeholder="Tell customers about your store" multiline />

                {/* Category — modal picker */}
                <View>
                  <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>Category *</Text>
                  <TouchableOpacity
                    onPress={() => setShowCategoryModal(true)}
                    style={{
                      backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14,
                      paddingVertical: 13, flexDirection: 'row', alignItems: 'center',
                    }}
                  >
                    <Text style={{ flex: 1, fontSize: 14, color: category ? '#0D0D0D' : '#C7C7CC' }}>
                      {category || 'Select a category'}
                    </Text>
                    <Ionicons name="chevron-down-outline" size={16} color="#8E8E93" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Contact */}
            <View>
              <SectionHeader>Contact</SectionHeader>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
                <Field label="Contact Email *" value={contactEmail} onChangeText={setContactEmail} placeholder="store@email.com" keyboardType="email-address" autoCapitalize="none" />
                <Field label="Contact Phone" value={contactPhone} onChangeText={setContactPhone} placeholder="08012345678" keyboardType="phone-pad" autoCapitalize="none" />
                <Field label="WhatsApp Number" value={whatsappNumber} onChangeText={setWhatsappNumber} placeholder="08012345678" keyboardType="phone-pad" autoCapitalize="none" />
                <Field label="Address" value={address} onChangeText={setAddress} placeholder="Store address (optional)" />
              </View>
            </View>

            {/* Save button (first setup) */}
            {isFirstSetup && (
              <TouchableOpacity
                onPress={handleSave}
                disabled={saving}
                style={{
                  backgroundColor: '#0D0D0D', borderRadius: 16,
                  paddingVertical: 16, alignItems: 'center', opacity: saving ? 0.6 : 1,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>
                  {saving ? 'Creating store...' : 'Create Store & Go Live'}
                </Text>
              </TouchableOpacity>
            )}

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
