import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, Alert, Modal, Image, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, getFashionStyles, getFashionCategories,
  getFashionMeasurementTemplates,
  createFashionStyle, updateFashionStyle, deleteFashionStyle, uploadImage,
} from '../../../lib/firestore';
import type { FashionCategory, FashionMeasurementTemplate, FashionStyle } from '@kuxtoma/core';

type Draft = {
  name: string; description: string;
  basePrice: string; salePrice: string;
  estimatedDays: string; category: string;
  isFeatured: boolean; measurementTemplateId: string;
};
const EMPTY: Draft = { name: '', description: '', basePrice: '', salePrice: '', estimatedDays: '', category: '', isFeatured: false, measurementTemplateId: '' };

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
  const [categories, setCategories] = useState<FashionCategory[]>([]);
  const [measurementTemplates, setMeasurementTemplates] = useState<FashionMeasurementTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FashionStyle | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [newImages, setNewImages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [togglingId, setTogglingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      const [sts, cats, tmps] = await Promise.all([getFashionStyles(s.id), getFashionCategories(s.id), getFashionMeasurementTemplates(s.id)]);
      setStyles(sts);
      setCategories(cats);
      setMeasurementTemplates(tmps);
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
      salePrice: style.salePrice ? String(style.salePrice) : '',
      estimatedDays: String(style.estimatedDays),
      category: style.category ?? '',
      isFeatured: style.isFeatured ?? false,
      measurementTemplateId: style.measurementTemplateId ?? '',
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
    });
    if (!result.canceled) {
      setNewImages((prev) => [...prev, ...result.assets.map((a) => a.uri)]);
    }
  }

  function removeNewImage(uri: string) {
    setNewImages((prev) => prev.filter((u) => u !== uri));
  }

  async function handleSave() {
    if (!storeId) {
      Alert.alert('Error', 'Store not loaded yet, please try again');
      return;
    }
    if (!draft.name.trim() || !draft.basePrice || !draft.estimatedDays) {
      Alert.alert('Missing fields', 'Name, price, and estimated days are required');
      return;
    }
    const salePrice = draft.salePrice ? Number(draft.salePrice) : undefined;
    if (salePrice !== undefined && salePrice >= Number(draft.basePrice)) {
      Alert.alert('Invalid sale price', 'Sale price must be less than base price');
      return;
    }
    setSaving(true);
    try {
      let imageUrls: string[] = editing?.imageUrls ?? [];
      if (newImages.length > 0) {
        const uploaded = await Promise.all(
          newImages.map((uri, i) =>
            uploadImage(uri, `stores/${storeId}/fashionStyles/${Date.now()}_${i}.jpg`)
          )
        );
        imageUrls = [...imageUrls, ...uploaded];
      }

      const payload = {
        name: draft.name.trim(),
        ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
        basePrice: Number(draft.basePrice),
        ...(salePrice !== undefined ? { salePrice } : {}),
        estimatedDays: Number(draft.estimatedDays),
        ...(draft.category ? { category: draft.category } : {}),
        isFeatured: draft.isFeatured,
        ...(draft.measurementTemplateId ? { measurementTemplateId: draft.measurementTemplateId } : {}),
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
      Alert.alert('Failed to save style', msg);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(style: FashionStyle) {
    if (togglingId) return;
    setTogglingId(style.id);
    try {
      await updateFashionStyle(storeId, style.id, { isActive: !style.isActive });
      setStyles((prev) => prev.map((s) => s.id === style.id ? { ...s, isActive: !s.isActive } : s));
    } finally {
      setTogglingId('');
    }
  }

  function confirmDelete(style: FashionStyle) {
    Alert.alert('Delete Style', `Delete "${style.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          setDeletingId(style.id);
          try {
            await deleteFashionStyle(storeId, style.id);
            setStyles((prev) => prev.filter((s) => s.id !== style.id));
            Toast.show({ type: 'success', text1: 'Style deleted' });
          } finally {
            setDeletingId('');
          }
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
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity onPress={() => router.push('/fashion/categories' as never)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: '#3A3A3C' }}>
              <Text style={{ color: '#8E8E93', fontSize: 13, fontWeight: '600' }}>Categories</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={openNew} style={{ backgroundColor: '#6B6CF4', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 }}>
              <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>+ Add</Text>
            </TouchableOpacity>
          </View>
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
                  {style.imageUrls[0] ? (
                    <Image source={{ uri: style.imageUrls[0] }} style={{ width: '100%', height: 160 }} resizeMode="cover" />
                  ) : (
                    <View style={{ width: '100%', height: 100, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="image-outline" size={32} color="#C7C7CC" />
                    </View>
                  )}
                  <View style={{ padding: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4, gap: 8 }}>
                      <Text style={{ fontSize: 16, fontWeight: '700', color: '#0D0D0D', flex: 1 }}>{style.name}</Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {style.isFeatured && (
                          <View style={{ paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, backgroundColor: '#FEF3C7' }}>
                            <Text style={{ fontSize: 9, fontWeight: '700', color: '#D97706' }}>FEATURED</Text>
                          </View>
                        )}
                        <View style={{ paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, backgroundColor: style.isActive ? '#D1FAE5' : '#F2F2F7' }}>
                          <Text style={{ fontSize: 9, fontWeight: '700', color: style.isActive ? '#059669' : '#8E8E93' }}>
                            {style.isActive ? 'Active' : 'Hidden'}
                          </Text>
                        </View>
                      </View>
                    </View>
                    {style.category ? (
                      <Text style={{ fontSize: 11, color: '#AAAAAA', marginBottom: 4 }}>{style.category}</Text>
                    ) : null}
                    {style.description ? (
                      <Text style={{ fontSize: 13, color: '#8E8E93', marginBottom: 8 }} numberOfLines={2}>{style.description}</Text>
                    ) : null}
                    <Text style={{ fontSize: 13, color: '#0D0D0D' }}>
                      {style.salePrice ? (
                        <>
                          <Text style={{ fontWeight: '700', color: '#EF4444' }}>₦{style.salePrice.toLocaleString()}</Text>
                          <Text style={{ color: '#AAAAAA', textDecorationLine: 'line-through' }}> ₦{style.basePrice.toLocaleString()}</Text>
                        </>
                      ) : (
                        <Text style={{ fontWeight: '700' }}>₦{style.basePrice.toLocaleString()}</Text>
                      )}
                      <Text style={{ color: '#8E8E93' }}> · ~{style.estimatedDays} days · {style.imageUrls.length} photo{style.imageUrls.length !== 1 ? 's' : ''}</Text>
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
                    <TouchableOpacity onPress={() => toggleActive(style)} disabled={togglingId === style.id} style={{ flex: 1, paddingVertical: 12, alignItems: 'center', opacity: togglingId === style.id ? 0.5 : 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#6B6CF4' }}>{style.isActive ? 'Hide' : 'Show'}</Text>
                    </TouchableOpacity>
                    <View style={{ width: 1, backgroundColor: '#F2F2F7' }} />
                    <TouchableOpacity onPress={() => openEdit(style)} style={{ flex: 1, paddingVertical: 12, alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0D0D0D' }}>Edit</Text>
                    </TouchableOpacity>
                    <View style={{ width: 1, backgroundColor: '#F2F2F7' }} />
                    <TouchableOpacity onPress={() => confirmDelete(style)} disabled={deletingId === style.id} style={{ flex: 1, paddingVertical: 12, alignItems: 'center', opacity: deletingId === style.id ? 0.5 : 1 }}>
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
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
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

            {/* Prices */}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={S.label}>Base Price (₦) *</Text>
                <TextInput style={S.input} value={draft.basePrice} onChangeText={(v) => setDraft((p) => ({ ...p, basePrice: v }))} keyboardType="numeric" placeholder="25000" placeholderTextColor="#C7C7CC" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.label}>Sale Price (₦)</Text>
                <TextInput style={S.input} value={draft.salePrice} onChangeText={(v) => setDraft((p) => ({ ...p, salePrice: v }))} keyboardType="numeric" placeholder="optional" placeholderTextColor="#C7C7CC" />
              </View>
            </View>

            {/* Days + Category */}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={S.label}>Est. Days *</Text>
                <TextInput style={S.input} value={draft.estimatedDays} onChangeText={(v) => setDraft((p) => ({ ...p, estimatedDays: v }))} keyboardType="numeric" placeholder="7" placeholderTextColor="#C7C7CC" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.label}>Category</Text>
                <TouchableOpacity
                  onPress={() => setShowCategoryPicker(true)}
                  style={[S.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
                >
                  <Text style={{ fontSize: 15, color: draft.category ? '#0D0D0D' : '#C7C7CC' }}>
                    {draft.category || 'None'}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color="#8E8E93" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Measurement Template */}
            <View style={{ marginBottom: 16 }}>
              <Text style={S.label}>Measurement Template</Text>
              <TouchableOpacity
                onPress={() => setShowTemplatePicker(true)}
                style={[S.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
              >
                <Text style={{ fontSize: 15, color: draft.measurementTemplateId ? '#0D0D0D' : '#C7C7CC' }}>
                  {measurementTemplates.find((t) => t.id === draft.measurementTemplateId)?.name ?? 'None (use defaults)'}
                </Text>
                <Ionicons name="chevron-down" size={16} color="#8E8E93" />
              </TouchableOpacity>
              {measurementTemplates.length === 0 && (
                <Text style={{ fontSize: 11, color: '#AAAAAA', marginTop: 4 }}>Create templates in Fabrics & Measurements first.</Text>
              )}
            </View>

            {/* Featured toggle */}
            <TouchableOpacity
              onPress={() => setDraft((p) => ({ ...p, isFeatured: !p.isFeatured }))}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: 12, padding: 14 }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#0D0D0D' }}>Featured Style</Text>
                <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 2 }}>Shown in Featured Styles sections on your storefront</Text>
              </View>
              <View style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: draft.isFeatured ? '#6B6CF4' : '#E5E5EA', justifyContent: 'center', paddingHorizontal: 2 }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.2, shadowRadius: 2, elevation: 2, alignSelf: draft.isFeatured ? 'flex-end' : 'flex-start' }} />
              </View>
            </TouchableOpacity>

            {/* Photos */}
            <View>
              <Text style={S.label}>
                Photos {editing && editing.imageUrls.length > 0 ? '(new photos add to existing)' : ''}
              </Text>
              {editing && editing.imageUrls.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }} contentContainerStyle={{ gap: 8 }}>
                  {editing.imageUrls.map((url, i) => (
                    <Image key={i} source={{ uri: url }} style={{ width: 80, height: 80, borderRadius: 10 }} resizeMode="cover" />
                  ))}
                </ScrollView>
              )}
              {newImages.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }} contentContainerStyle={{ gap: 8 }}>
                  {newImages.map((uri) => (
                    <View key={uri} style={{ position: 'relative' }}>
                      <Image source={{ uri }} style={{ width: 80, height: 80, borderRadius: 10 }} resizeMode="cover" />
                      <TouchableOpacity
                        onPress={() => removeNewImage(uri)}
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
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Category picker modal */}
      <Modal visible={showCategoryPicker} animationType="slide" transparent onRequestClose={() => setShowCategoryPicker(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 36 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#0D0D0D' }}>Select Category</Text>
              <TouchableOpacity onPress={() => setShowCategoryPicker(false)}>
                <Ionicons name="close" size={22} color="#8E8E93" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              onPress={() => { setDraft((p) => ({ ...p, category: '' })); setShowCategoryPicker(false); }}
              style={{ paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}
            >
              <Text style={{ fontSize: 15, color: '#8E8E93' }}>— No category —</Text>
              {!draft.category && <Ionicons name="checkmark" size={18} color="#6B6CF4" />}
            </TouchableOpacity>
            {categories.length === 0 ? (
              <View style={{ padding: 24, alignItems: 'center' }}>
                <Text style={{ color: '#8E8E93', fontSize: 14 }}>No categories yet. Add them in Categories.</Text>
              </View>
            ) : (
              categories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => { setDraft((p) => ({ ...p, category: cat.name })); setShowCategoryPicker(false); }}
                  style={{ paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}
                >
                  <Text style={{ fontSize: 15, color: '#0D0D0D' }}>{cat.name}</Text>
                  {draft.category === cat.name && <Ionicons name="checkmark" size={18} color="#6B6CF4" />}
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>
      </Modal>

      {/* Template picker modal */}
      <Modal visible={showTemplatePicker} animationType="slide" transparent onRequestClose={() => setShowTemplatePicker(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 36 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#0D0D0D' }}>Select Template</Text>
              <TouchableOpacity onPress={() => setShowTemplatePicker(false)}>
                <Ionicons name="close" size={22} color="#8E8E93" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              onPress={() => { setDraft((p) => ({ ...p, measurementTemplateId: '' })); setShowTemplatePicker(false); }}
              style={{ paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}
            >
              <View>
                <Text style={{ fontSize: 15, color: '#0D0D0D' }}>None</Text>
                <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 1 }}>Use default measurement fields</Text>
              </View>
              {!draft.measurementTemplateId && <Ionicons name="checkmark" size={18} color="#6B6CF4" />}
            </TouchableOpacity>
            {measurementTemplates.length === 0 ? (
              <View style={{ padding: 24, alignItems: 'center' }}>
                <Text style={{ color: '#8E8E93', fontSize: 14 }}>No templates yet. Create them in Fabrics & Measurements.</Text>
              </View>
            ) : (
              measurementTemplates.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => { setDraft((p) => ({ ...p, measurementTemplateId: t.id })); setShowTemplatePicker(false); }}
                  style={{ paddingHorizontal: 20, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}
                >
                  <View>
                    <Text style={{ fontSize: 15, color: '#0D0D0D' }}>{t.name}</Text>
                    <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 1 }}>
                      {t.fields.length} field{t.fields.length !== 1 ? 's' : ''}
                      {t.fabrics.length > 0 ? ` · ${t.fabrics.length} fabric${t.fabrics.length !== 1 ? 's' : ''}` : ''}
                    </Text>
                  </View>
                  {draft.measurementTemplateId === t.id && <Ionicons name="checkmark" size={18} color="#6B6CF4" />}
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
