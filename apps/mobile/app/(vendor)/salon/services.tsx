import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, Alert, Modal, Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, getSalonServices,
  createSalonService, updateSalonService, deleteSalonService,
  uploadImage,
} from '../../../lib/firestore';
import type { SalonService } from '@kuxtoma/core';

const SERVICE_CATEGORIES = ['Hair', 'Nails', 'Skin & Facials', 'Waxing', 'Massage', 'Makeup', 'Lashes & Brows', 'Other'];

const EMPTY = { name: '', category: '', description: '', price: '', salePrice: '', durationMinutes: '60' };

const S = {
  input: {
    borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12,
    backgroundColor: '#F9F9F9', paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#0D0D0D',
  } as const,
  label: { fontSize: 12, fontWeight: '700' as const, color: '#8E8E93', marginBottom: 6, letterSpacing: 0.5 },
  card: {
    backgroundColor: '#fff', borderRadius: 16, marginBottom: 12,
    overflow: 'hidden' as const,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
};

export default function SalonServicesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [services, setServices] = useState<SalonService[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showCatPicker, setShowCatPicker] = useState(false);
  const [editing, setEditing] = useState<SalonService | null>(null);
  const [draft, setDraft] = useState(EMPTY);
  const [pickedUris, setPickedUris] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setServices(await getSalonServices(s.id));
      setLoading(false);
    });
  }, [user]));

  function openNew() {
    setEditing(null);
    setDraft(EMPTY);
    setPickedUris([]);
    setShowForm(true);
  }

  function openEdit(svc: SalonService) {
    setEditing(svc);
    setDraft({
      name: svc.name,
      category: svc.category,
      description: svc.description ?? '',
      price: String(svc.price),
      salePrice: svc.salePrice != null ? String(svc.salePrice) : '',
      durationMinutes: String(svc.durationMinutes),
    });
    setPickedUris([]);
    setShowForm(true);
  }

  async function pickImages() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.85,
    });
    if (!result.canceled) {
      setPickedUris((prev) => [...prev, ...result.assets.map((a) => a.uri)]);
    }
  }

  async function removePickedUri(uri: string) {
    setPickedUris((prev) => prev.filter((u) => u !== uri));
  }

  async function removeExistingImage(url: string) {
    if (!editing) return;
    const updated = (editing.imageUrls ?? []).filter((u) => u !== url);
    await updateSalonService(storeId, editing.id, { imageUrls: updated });
    setServices((prev) => prev.map((s) => s.id === editing.id ? { ...s, imageUrls: updated } : s));
    setEditing((e) => e ? { ...e, imageUrls: updated } : e);
  }

  async function handleSave() {
    if (!draft.name.trim() || !draft.category || !draft.price || !draft.durationMinutes) {
      Toast.show({ type: 'error', text1: 'Name, category, price and duration are required' });
      return;
    }
    setSaving(true);
    try {
      let imageUrls: string[] = editing?.imageUrls ?? [];
      if (pickedUris.length > 0) {
        const uploaded = await Promise.all(
          pickedUris.map((uri, i) =>
            uploadImage(uri, `stores/${storeId}/salonServices/${Date.now()}_${i}.jpg`)
          )
        );
        imageUrls = [...imageUrls, ...uploaded];
      }

      const salePrice = draft.salePrice.trim() ? Number(draft.salePrice) : undefined;
      const payload = {
        name: draft.name.trim(),
        category: draft.category,
        ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
        price: Number(draft.price),
        ...(salePrice !== undefined ? { salePrice } : {}),
        durationMinutes: Number(draft.durationMinutes),
        imageUrls,
        isActive: editing?.isActive ?? true,
      };

      if (editing) {
        await updateSalonService(storeId, editing.id, payload);
        setServices((prev) => prev.map((s) => s.id === editing.id ? { ...s, ...payload } : s));
        Toast.show({ type: 'success', text1: 'Service updated' });
      } else {
        const id = await createSalonService(storeId, payload);
        setServices((prev) => [{ id, storeId, ...payload } as SalonService, ...prev]);
        Toast.show({ type: 'success', text1: 'Service added' });
      }
      setShowForm(false);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save service' });
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(svc: SalonService) {
    await updateSalonService(storeId, svc.id, { isActive: !svc.isActive });
    setServices((prev) => prev.map((s) => s.id === svc.id ? { ...s, isActive: !s.isActive } : s));
  }

  function confirmDelete(svc: SalonService) {
    Alert.alert('Delete Service', `Delete "${svc.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deleteSalonService(storeId, svc.id);
          setServices((prev) => prev.filter((s) => s.id !== svc.id));
          Toast.show({ type: 'success', text1: 'Service deleted' });
        },
      },
    ]);
  }

  const existingImages = editing?.imageUrls ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => router.back()} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
              <Ionicons name="arrow-back" size={18} color="#fff" />
            </TouchableOpacity>
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Salon</Text>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Services</Text>
            </View>
          </View>
          <TouchableOpacity onPress={openNew} style={{ backgroundColor: '#6B6CF4', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 }}>
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>+ Add</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <View style={{ flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
        {loading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color="#6B6CF4" />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
            {services.length === 0 ? (
              <View style={{ alignItems: 'center', padding: 40 }}>
                <Ionicons name="cut-outline" size={48} color="#C7C7CC" />
                <Text style={{ fontSize: 17, fontWeight: '700', color: '#0D0D0D', marginTop: 16, marginBottom: 8 }}>No services yet</Text>
                <Text style={{ fontSize: 14, color: '#8E8E93', textAlign: 'center', lineHeight: 22 }}>
                  Add your salon services so customers can browse and book appointments.
                </Text>
                <TouchableOpacity onPress={openNew} style={{ marginTop: 20, backgroundColor: '#6B6CF4', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Add First Service</Text>
                </TouchableOpacity>
              </View>
            ) : (
              services.map((svc) => (
                <View key={svc.id} style={S.card}>
                  {(svc.imageUrls ?? []).length > 0 && (
                    <Image
                      source={{ uri: svc.imageUrls![0] }}
                      style={{ width: '100%', height: 160 }}
                      resizeMode="cover"
                    />
                  )}
                  <View style={{ padding: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text style={{ fontSize: 16, fontWeight: '700', color: '#0D0D0D', flex: 1 }}>{svc.name}</Text>
                      <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: svc.isActive ? '#D1FAE5' : '#F2F2F7' }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: svc.isActive ? '#059669' : '#8E8E93' }}>
                          {svc.isActive ? 'Active' : 'Hidden'}
                        </Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 12, color: '#6B6CF4', fontWeight: '600', marginBottom: 4 }}>{svc.category}</Text>
                    {svc.description ? (
                      <Text style={{ fontSize: 13, color: '#8E8E93', marginBottom: 6 }} numberOfLines={2}>{svc.description}</Text>
                    ) : null}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {svc.salePrice != null ? (
                        <>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#EF4444' }}>₦{svc.salePrice.toLocaleString()}</Text>
                          <Text style={{ fontSize: 13, color: '#8E8E93', textDecorationLine: 'line-through' }}>₦{svc.price.toLocaleString()}</Text>
                        </>
                      ) : (
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>₦{svc.price.toLocaleString()}</Text>
                      )}
                      <Text style={{ fontSize: 13, color: '#8E8E93' }}>· {svc.durationMinutes} min</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
                    <TouchableOpacity onPress={() => toggleActive(svc)} style={{ flex: 1, paddingVertical: 12, alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#6B6CF4' }}>{svc.isActive ? 'Hide' : 'Show'}</Text>
                    </TouchableOpacity>
                    <View style={{ width: 1, backgroundColor: '#F2F2F7' }} />
                    <TouchableOpacity onPress={() => openEdit(svc)} style={{ flex: 1, paddingVertical: 12, alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0D0D0D' }}>Edit</Text>
                    </TouchableOpacity>
                    <View style={{ width: 1, backgroundColor: '#F2F2F7' }} />
                    <TouchableOpacity onPress={() => confirmDelete(svc)} style={{ flex: 1, paddingVertical: 12, alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#EF4444' }}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </View>

      {/* Add/Edit Modal */}
      <Modal visible={showForm} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowForm(false)}>
        <View style={{ flex: 1, backgroundColor: '#F2F2F7' }}>
          <View style={{ backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0D0D0D' }}>{editing ? 'Edit Service' : 'New Service'}</Text>
            <TouchableOpacity onPress={() => setShowForm(false)}>
              <Ionicons name="close" size={24} color="#8E8E93" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            {/* Name */}
            <View>
              <Text style={S.label}>Service Name *</Text>
              <TextInput style={S.input} value={draft.name} onChangeText={(v) => setDraft((p) => ({ ...p, name: v }))} placeholder="e.g. Full Hair Braiding" placeholderTextColor="#C7C7CC" />
            </View>

            {/* Category */}
            <View>
              <Text style={S.label}>Category *</Text>
              <TouchableOpacity onPress={() => setShowCatPicker(true)} style={[S.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
                <Text style={{ fontSize: 15, color: draft.category ? '#0D0D0D' : '#C7C7CC' }}>{draft.category || 'Select category...'}</Text>
                <Ionicons name="chevron-down" size={16} color="#C7C7CC" />
              </TouchableOpacity>
            </View>

            {/* Description */}
            <View>
              <Text style={S.label}>Description</Text>
              <TextInput style={[S.input, { height: 80, textAlignVertical: 'top' }]} value={draft.description} onChangeText={(v) => setDraft((p) => ({ ...p, description: v }))} placeholder="Describe the service..." placeholderTextColor="#C7C7CC" multiline />
            </View>

            {/* Price + Sale Price */}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={S.label}>Price (₦) *</Text>
                <TextInput style={S.input} value={draft.price} onChangeText={(v) => setDraft((p) => ({ ...p, price: v }))} keyboardType="numeric" placeholder="5000" placeholderTextColor="#C7C7CC" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.label}>Sale Price (₦)</Text>
                <TextInput style={S.input} value={draft.salePrice} onChangeText={(v) => setDraft((p) => ({ ...p, salePrice: v }))} keyboardType="numeric" placeholder="Optional" placeholderTextColor="#C7C7CC" />
              </View>
            </View>

            {/* Duration */}
            <View>
              <Text style={S.label}>Duration (min) *</Text>
              <TextInput style={S.input} value={draft.durationMinutes} onChangeText={(v) => setDraft((p) => ({ ...p, durationMinutes: v }))} keyboardType="numeric" placeholder="60" placeholderTextColor="#C7C7CC" />
            </View>

            {/* Photos */}
            <View>
              <Text style={S.label}>
                Photos{existingImages.length > 0 ? ' (new photos add to existing)' : ''}
              </Text>

              {/* Existing images */}
              {existingImages.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {existingImages.map((url, i) => (
                      <View key={i} style={{ position: 'relative' }}>
                        <Image source={{ uri: url }} style={{ width: 80, height: 80, borderRadius: 8 }} resizeMode="cover" />
                        <TouchableOpacity
                          onPress={() => removeExistingImage(url)}
                          style={{ position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>×</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              )}

              {/* New picked images */}
              {pickedUris.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {pickedUris.map((uri, i) => (
                      <View key={i} style={{ position: 'relative' }}>
                        <Image source={{ uri }} style={{ width: 80, height: 80, borderRadius: 8 }} resizeMode="cover" />
                        <TouchableOpacity
                          onPress={() => removePickedUri(uri)}
                          style={{ position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>×</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              )}

              <TouchableOpacity
                onPress={pickImages}
                style={{ borderWidth: 1, borderColor: '#E5E5EA', borderStyle: 'dashed', borderRadius: 12, paddingVertical: 14, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8, backgroundColor: '#F9F9F9' }}
              >
                <Ionicons name="camera-outline" size={20} color="#8E8E93" />
                <Text style={{ fontSize: 14, color: '#8E8E93', fontWeight: '600' }}>
                  {pickedUris.length > 0 ? `${pickedUris.length} photo${pickedUris.length !== 1 ? 's' : ''} selected — add more` : 'Add photos'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          <View style={{ padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
            <TouchableOpacity onPress={handleSave} disabled={saving} style={{ backgroundColor: '#6B6CF4', paddingVertical: 16, borderRadius: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}>
              {saving
                ? <ActivityIndicator color="#fff" />
                : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{editing ? 'Save Changes' : 'Add Service'}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Category picker */}
      <Modal visible={showCatPicker} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowCatPicker(false)}>
        <View style={{ flex: 1, backgroundColor: '#F2F2F7' }}>
          <View style={{ backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0D0D0D' }}>Category</Text>
            <TouchableOpacity onPress={() => setShowCatPicker(false)}><Ionicons name="close" size={24} color="#8E8E93" /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
            {SERVICE_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                onPress={() => { setDraft((p) => ({ ...p, category: cat })); setShowCatPicker(false); }}
                style={{ backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 18, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <Text style={{ fontSize: 16, fontWeight: '600', color: '#0D0D0D' }}>{cat}</Text>
                {draft.category === cat && <Ionicons name="checkmark" size={20} color="#6B6CF4" />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
