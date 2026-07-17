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
  getStoreByVendorId, getFashionStyles,
  createFashionStyle, updateFashionStyle, deleteFashionStyle, uploadBase64Image,
} from '../../../lib/firestore';
import type { FashionStyle } from '@kuxtoma/core';

const EMPTY = { name: '', description: '', basePrice: '', estimatedDays: '' };

type NewImage = { uri: string; base64: string };

const S = {
  input: {
    borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12,
    backgroundColor: '#F9F9F9', paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#0D0D0D',
  } as const,
  label: { fontSize: 12, fontWeight: '700' as const, color: '#8E8E93', marginBottom: 6, letterSpacing: 0.5 },
  card: {
    backgroundColor: '#fff', borderRadius: 16,
    marginBottom: 12, overflow: 'hidden' as const,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
};

export default function FashionStylesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [styles, setStyles] = useState<FashionStyle[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FashionStyle | null>(null);
  const [draft, setDraft] = useState(EMPTY);
  const [newImages, setNewImages] = useState<NewImage[]>([]);
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setStyles(await getFashionStyles(s.id));
      setLoading(false);
    });
  }, [user]));

  function openNew() {
    setEditing(null);
    setDraft(EMPTY);
    setNewImages([]);
    setShowForm(true);
  }

  function openEdit(style: FashionStyle) {
    setEditing(style);
    setDraft({
      name: style.name,
      description: style.description ?? '',
      basePrice: String(style.basePrice),
      estimatedDays: String(style.estimatedDays),
    });
    setNewImages([]);
    setShowForm(true);
  }

  async function pickImages() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Toast.show({ type: 'error', text1: 'Photo library permission is required' });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.75,
      selectionLimit: 5,
      base64: true,
    });
    if (!result.canceled) {
      const picked: NewImage[] = result.assets
        .filter((a) => a.base64)
        .map((a) => ({ uri: a.uri, base64: a.base64! }));
      setNewImages((prev) => [...prev, ...picked]);
    }
  }

  function removeNewImage(uri: string) {
    setNewImages((prev) => prev.filter((img) => img.uri !== uri));
  }

  async function handleSave() {
    if (!storeId) {
      Toast.show({ type: 'error', text1: 'Store not loaded yet, please try again' });
      return;
    }
    if (!draft.name.trim() || !draft.basePrice || !draft.estimatedDays) {
      Toast.show({ type: 'error', text1: 'Name, price, and estimated days are required' });
      return;
    }
    setSaving(true);
    try {
      let imageUrls: string[] = editing?.imageUrls ?? [];
      if (newImages.length > 0) {
        const uploaded = await Promise.all(
          newImages.map((img, i) =>
            uploadBase64Image(img.base64, `stores/${storeId}/fashionStyles/${Date.now()}_${i}.jpg`)
          )
        );
        imageUrls = [...imageUrls, ...uploaded];
      }

      const payload = {
        name: draft.name.trim(),
        description: draft.description.trim() || undefined,
        basePrice: Number(draft.basePrice),
        estimatedDays: Number(draft.estimatedDays),
        imageUrls,
        isActive: editing?.isActive ?? true,
      };
      if (editing) {
        await updateFashionStyle(storeId, editing.id, payload);
        setStyles((prev) => prev.map((s) => s.id === editing.id ? { ...s, ...payload } : s));
        Toast.show({ type: 'success', text1: 'Style updated' });
      } else {
        const id = await createFashionStyle(storeId, payload);
        setStyles((prev) => [{ id, storeId, ...payload } as FashionStyle, ...prev]);
        Toast.show({ type: 'success', text1: 'Style added' });
      }
      setShowForm(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      Toast.show({ type: 'error', text1: 'Failed to save style', text2: msg, visibilityTime: 6000 });
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(style: FashionStyle) {
    await updateFashionStyle(storeId, style.id, { isActive: !style.isActive });
    setStyles((prev) => prev.map((s) => s.id === style.id ? { ...s, isActive: !s.isActive } : s));
  }

  function confirmDelete(style: FashionStyle) {
    Alert.alert('Delete Style', `Delete "${style.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deleteFashionStyle(storeId, style.id);
          setStyles((prev) => prev.filter((s) => s.id !== style.id));
          Toast.show({ type: 'success', text1: 'Style deleted' });
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => router.back()} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
              <Ionicons name="arrow-back" size={18} color="#fff" />
            </TouchableOpacity>
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Fashion</Text>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Styles</Text>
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
            {styles.length === 0 ? (
              <View style={{ alignItems: 'center', padding: 40 }}>
                <Ionicons name="color-palette-outline" size={48} color="#C7C7CC" />
                <Text style={{ fontSize: 17, fontWeight: '700', color: '#0D0D0D', marginTop: 16, marginBottom: 8 }}>No styles yet</Text>
                <Text style={{ fontSize: 14, color: '#8E8E93', textAlign: 'center', lineHeight: 22 }}>
                  Add your first design style so customers can browse and place custom orders.
                </Text>
                <TouchableOpacity onPress={openNew} style={{ marginTop: 20, backgroundColor: '#6B6CF4', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Add First Style</Text>
                </TouchableOpacity>
              </View>
            ) : (
              styles.map((style) => (
                <View key={style.id} style={S.card}>
                  {/* Cover photo */}
                  {style.imageUrls[0] ? (
                    <Image source={{ uri: style.imageUrls[0] }} style={{ width: '100%', height: 160 }} resizeMode="cover" />
                  ) : (
                    <View style={{ width: '100%', height: 100, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="image-outline" size={32} color="#C7C7CC" />
                    </View>
                  )}
                  <View style={{ padding: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 }}>
                      <Text style={{ fontSize: 16, fontWeight: '700', color: '#0D0D0D', flex: 1 }}>{style.name}</Text>
                      <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: style.isActive ? '#D1FAE5' : '#F2F2F7' }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: style.isActive ? '#059669' : '#8E8E93' }}>
                          {style.isActive ? 'Active' : 'Hidden'}
                        </Text>
                      </View>
                    </View>
                    {style.description ? (
                      <Text style={{ fontSize: 13, color: '#8E8E93', marginBottom: 8 }} numberOfLines={2}>{style.description}</Text>
                    ) : null}
                    <Text style={{ fontSize: 13, color: '#0D0D0D' }}>
                      <Text style={{ fontWeight: '700' }}>₦{style.basePrice.toLocaleString()}</Text>
                      <Text style={{ color: '#8E8E93' }}> · ~{style.estimatedDays} days · {style.imageUrls.length} photo{style.imageUrls.length !== 1 ? 's' : ''}</Text>
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
                    <TouchableOpacity onPress={() => toggleActive(style)} style={{ flex: 1, paddingVertical: 12, alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#6B6CF4' }}>{style.isActive ? 'Hide' : 'Show'}</Text>
                    </TouchableOpacity>
                    <View style={{ width: 1, backgroundColor: '#F2F2F7' }} />
                    <TouchableOpacity onPress={() => openEdit(style)} style={{ flex: 1, paddingVertical: 12, alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0D0D0D' }}>Edit</Text>
                    </TouchableOpacity>
                    <View style={{ width: 1, backgroundColor: '#F2F2F7' }} />
                    <TouchableOpacity onPress={() => confirmDelete(style)} style={{ flex: 1, paddingVertical: 12, alignItems: 'center' }}>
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
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0D0D0D' }}>{editing ? 'Edit Style' : 'New Style'}</Text>
            <TouchableOpacity onPress={() => setShowForm(false)}>
              <Ionicons name="close" size={24} color="#8E8E93" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            <View>
              <Text style={S.label}>Style Name *</Text>
              <TextInput style={S.input} value={draft.name} onChangeText={(v) => setDraft((p) => ({ ...p, name: v }))} placeholder="e.g. Ankara Maxi Dress" placeholderTextColor="#C7C7CC" />
            </View>
            <View>
              <Text style={S.label}>Description</Text>
              <TextInput style={[S.input, { height: 80, textAlignVertical: 'top' }]} value={draft.description} onChangeText={(v) => setDraft((p) => ({ ...p, description: v }))} placeholder="Describe the style..." placeholderTextColor="#C7C7CC" multiline />
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={S.label}>Base Price (₦) *</Text>
                <TextInput style={S.input} value={draft.basePrice} onChangeText={(v) => setDraft((p) => ({ ...p, basePrice: v }))} keyboardType="numeric" placeholder="25000" placeholderTextColor="#C7C7CC" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.label}>Est. Days *</Text>
                <TextInput style={S.input} value={draft.estimatedDays} onChangeText={(v) => setDraft((p) => ({ ...p, estimatedDays: v }))} keyboardType="numeric" placeholder="7" placeholderTextColor="#C7C7CC" />
              </View>
            </View>

            {/* Photos */}
            <View>
              <Text style={S.label}>
                Photos {editing && editing.imageUrls.length > 0 ? '(new photos add to existing)' : ''}
              </Text>

              {/* Existing photos (edit mode) */}
              {editing && editing.imageUrls.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }} contentContainerStyle={{ gap: 8 }}>
                  {editing.imageUrls.map((url, i) => (
                    <Image key={i} source={{ uri: url }} style={{ width: 80, height: 80, borderRadius: 10 }} resizeMode="cover" />
                  ))}
                </ScrollView>
              )}

              {/* Newly selected photos */}
              {newImages.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }} contentContainerStyle={{ gap: 8 }}>
                  {newImages.map((img) => (
                    <View key={img.uri} style={{ position: 'relative' }}>
                      <Image source={{ uri: img.uri }} style={{ width: 80, height: 80, borderRadius: 10 }} resizeMode="cover" />
                      <TouchableOpacity
                        onPress={() => removeNewImage(img.uri)}
                        style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Ionicons name="close" size={12} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}

              <TouchableOpacity
                onPress={pickImages}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderColor: '#6B6CF4', borderStyle: 'dashed', borderRadius: 12, paddingVertical: 14 }}
              >
                <Ionicons name="images-outline" size={20} color="#6B6CF4" />
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#6B6CF4' }}>
                  {newImages.length > 0 ? `${newImages.length} photo${newImages.length !== 1 ? 's' : ''} selected — add more` : 'Select photos from library'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          <View style={{ padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={{ backgroundColor: '#6B6CF4', paddingVertical: 16, borderRadius: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
            >
              {saving
                ? <ActivityIndicator color="#fff" />
                : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{editing ? 'Save Changes' : 'Add Style'}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
