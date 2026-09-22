import { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Image, Alert,
  TextInput, Switch, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, getProduct, getCategories,
  updateProduct, deleteProduct, uploadImage,
} from '../../../lib/firestore';
import type { Category, Product, ProductVariantOption, ProductVariant, ModifierGroup, DietaryTag } from '@kuxtoma/core';
import { normalizeModifierGroups } from '@kuxtoma/core';
import RestaurantItemFields from '../../../components/RestaurantItemFields';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

function uuid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function buildVariantCombos(options: ProductVariantOption[], existing: ProductVariant[]): ProductVariant[] {
  if (!options.length || options.some(o => !o.values.length)) return [];
  const axes = options.map(o => o.values.map(v => ({ [o.name]: v })));
  let combos: Record<string, string>[] = [{}];
  for (const axis of axes) combos = combos.flatMap(c => axis.map(v => ({ ...c, ...v })));
  return combos.map(opts => {
    const key = JSON.stringify(opts);
    const ex  = existing.find(e => JSON.stringify(e.options) === key);
    return ex ?? { id: uuid(), options: opts, stock: 0 };
  });
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text style={{
      color: '#8E8E93', fontSize: 10, fontWeight: '700',
      letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 12,
    }}>
      {children}
    </Text>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text style={{ color: '#3C3C43', fontSize: 12, fontWeight: '600' }}>{label}</Text>
      {children}
    </View>
  );
}

const INP = {
  borderWidth: 1,
  borderColor: '#E5E5EA',
  borderRadius: 12,
  paddingHorizontal: 14,
  paddingVertical: 13,
  fontSize: 14,
  color: '#0D0D0D',
  backgroundColor: '#fff',
} as const;

export default function EditProductScreen() {
  const { id, storeId: paramStoreId } = useLocalSearchParams<{ id: string; storeId: string }>();
  const { user }  = useAuth();
  const router    = useRouter();

  const [storeId, setStoreId]     = useState(paramStoreId ?? '');
  const [product, setProduct]     = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting]   = useState(false);

  const [images, setImages]       = useState<string[]>([]);
  const [name, setName]           = useState('');
  const [description, setDesc]    = useState('');
  const [price, setPrice]         = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [stock, setStock]         = useState('');
  const [sku, setSku]             = useState('');
  const [category, setCategory]   = useState('');
  const [isFeatured, setFeatured] = useState(false);
  const [isActive, setActive]     = useState(true);

  // Restaurant menu-item state
  const [isRestaurant, setIsRestaurant]     = useState(false);
  const noun = isRestaurant ? 'Menu Item' : 'Product';
  const [prepTime, setPrepTime]             = useState('');
  const [dietaryTags, setDietaryTags]       = useState<DietaryTag[]>([]);
  const [modifierGroups, setModifierGroups] = useState<ModifierGroup[]>([]);
  const [isSoldOut, setSoldOut]           = useState(false);

  const [variantOptions, setVariantOptions] = useState<ProductVariantOption[]>([]);
  const [variants, setVariants]             = useState<ProductVariant[]>([]);
  const [newOptName, setNewOptName]         = useState('');
  const [newOptValues, setNewOptValues]     = useState<Record<number, string>>({});

  useEffect(() => {
    async function init() {
      if (!user || !id) return;
      let sid = paramStoreId;
      const s = await getStoreByVendorId(user.uid);
      if (s) setIsRestaurant(s.storeType === 'restaurant');
      if (!sid) {
        if (!s) { setLoading(false); return; }
        sid = s.id;
        setStoreId(sid);
      }
      const [p, cats] = await Promise.all([getProduct(sid, id), getCategories(sid)]);
      if (!p) { setLoading(false); return; }
      setProduct(p);
      setCategories(cats);
      setImages(p.imageUrls ?? []);
      setName(p.name);
      setDesc(p.description ?? '');
      setPrice(String(p.price));
      setSalePrice(p.salePrice ? String(p.salePrice) : '');
      setStock(p.stock != null ? String(p.stock) : '');
      setSku(p.sku ?? '');
      setCategory(p.category ?? '');
      setFeatured(p.isFeatured ?? false);
      setActive(p.isActive ?? true);
      setVariantOptions(p.variantOptions ?? []);
      setVariants(p.variants ?? []);
      setPrepTime(p.prepTimeMins != null ? String(p.prepTimeMins) : '');
      setDietaryTags(p.dietaryTags ?? []);
      setModifierGroups(p.modifierGroups ?? []);
      setSoldOut(p.isSoldOut ?? false);
      setLoading(false);
    }
    init();
  }, [user, id]);

  async function pickImages() {
    if (images.length >= 5) { Toast.show({ type: 'error', text1: 'Maximum 5 images' }); return; }
    Alert.alert('Add Photo', 'Choose source', [
      {
        text: 'Camera', onPress: async () => {
          const { status } = await ImagePicker.requestCameraPermissionsAsync();
          if (status !== 'granted') { Toast.show({ type: 'error', text1: 'Camera permission required' }); return; }
          const r = await ImagePicker.launchCameraAsync({ quality: 0.8, aspect: [1, 1] });
          if (!r.canceled) setImages(p => [...p, r.assets[0].uri].slice(0, 5));
        },
      },
      {
        text: 'Library', onPress: async () => {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') { Toast.show({ type: 'error', text1: 'Photo library permission required' }); return; }
          const r = await ImagePicker.launchImageLibraryAsync({
            quality: 0.8, aspect: [1, 1],
            allowsMultipleSelection: true, selectionLimit: 5 - images.length,
          });
          if (!r.canceled) setImages(p => [...p, ...r.assets.map(a => a.uri)].slice(0, 5));
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function addOption() {
    if (!newOptName.trim()) return;
    const updated = [...variantOptions, { name: newOptName.trim(), values: [] }];
    setVariantOptions(updated);
    setNewOptName('');
    setVariants(buildVariantCombos(updated, variants));
  }

  function removeOption(i: number) {
    const updated = variantOptions.filter((_, idx) => idx !== i);
    setVariantOptions(updated);
    setVariants(buildVariantCombos(updated, variants));
  }

  function addValue(optIdx: number) {
    const val = (newOptValues[optIdx] ?? '').trim();
    if (!val || variantOptions[optIdx].values.includes(val)) return;
    const updated = variantOptions.map((o, i) => i === optIdx ? { ...o, values: [...o.values, val] } : o);
    setVariantOptions(updated);
    setNewOptValues(p => ({ ...p, [optIdx]: '' }));
    setVariants(buildVariantCombos(updated, variants));
  }

  function removeValue(optIdx: number, val: string) {
    const updated = variantOptions.map((o, i) => i === optIdx ? { ...o, values: o.values.filter(v => v !== val) } : o);
    setVariantOptions(updated);
    setVariants(buildVariantCombos(updated, variants));
  }

  function updateVariantField(vid: string, field: 'stock' | 'price', value: string) {
    setVariants(p => p.map(v =>
      v.id === vid ? { ...v, [field]: value === '' ? (field === 'stock' ? 0 : undefined) : parseFloat(value) } : v
    ));
  }

  async function handleSave() {
    if (!name.trim()) { Toast.show({ type: 'error', text1: `${isRestaurant ? 'Item' : 'Product'} name is required` }); return; }
    if (!price.trim() || isNaN(parseFloat(price))) { Toast.show({ type: 'error', text1: 'Valid price is required' }); return; }
    if (!storeId || !id) return;
    setSaving(true);
    try {
      setUploading(true);
      const imageUrls = await Promise.all(
        images.map((uri, i) =>
          uri.startsWith('http')
            ? Promise.resolve(uri)
            : uploadImage(uri, `stores/${storeId}/products/${uuid()}_${i}.jpg`)
        )
      );
      setUploading(false);
      await updateProduct(storeId, id, {
        name: name.trim(), description: description.trim(),
        price: parseFloat(price),
        salePrice: salePrice.trim() ? parseFloat(salePrice) : undefined,
        stock: stock.trim() ? parseInt(stock, 10) : 0,
        sku: sku.trim() || undefined, category: category || undefined,
        isFeatured, isActive, imageUrls,
        variantOptions: !isRestaurant && variantOptions.length ? variantOptions : undefined,
        variants: !isRestaurant && variants.length ? variants : undefined,
        ...(isRestaurant ? {
          stock: 9999, // menu items don't track stock; large placeholder keeps legacy screens from showing "out of stock"
          trackStock: false,
          isSoldOut,
          prepTimeMins: prepTime.trim() ? Math.max(0, parseInt(prepTime, 10) || 0) : undefined,
          dietaryTags,
          modifierGroups: normalizeModifierGroups(modifierGroups),
        } : {}),
      });
      Toast.show({ type: 'success', text1: `${noun} updated` });
      router.back();
    } catch {
      Toast.show({ type: 'error', text1: `Failed to update ${noun.toLowerCase()}` });
    } finally { setSaving(false); setUploading(false); }
  }

  function handleDelete() {
    Alert.alert(
      `Delete ${noun}`,
      `Delete "${name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            if (!storeId || !id) return;
            setDeleting(true);
            try {
              await deleteProduct(storeId, id);
              Toast.show({ type: 'success', text1: `${noun} deleted` });
              router.back();
            } catch {
              Toast.show({ type: 'error', text1: `Failed to delete ${noun.toLowerCase()}` });
              setDeleting(false);
            }
          },
        },
      ]
    );
  }

  if (loading) return <Spinner />;
  if (!product) return (
    <View style={{ flex: 1, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#8E8E93', fontSize: 14 }}>Not found</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>

        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>

            {/* Nav row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{
                  width: 36, height: 36, borderRadius: 18,
                  backgroundColor: '#1C1C1E',
                  alignItems: 'center', justifyContent: 'center',
                  marginRight: 14,
                }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>
                  {isRestaurant ? 'Edit Menu Item' : 'Edit Product'}
                </Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }} numberOfLines={1}>
                  {product.name}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleSave}
                disabled={saving || uploading}
                style={{
                  paddingHorizontal: 16, paddingVertical: 9,
                  backgroundColor: '#6B6CF4', borderRadius: 20,
                }}
              >
                {saving || uploading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>Save</Text>
                }
              </TouchableOpacity>
            </View>

            {/* Image strip */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
              {images.map((uri, i) => (
                <View key={`${uri}-${i}`} style={{ position: 'relative' }}>
                  <Image
                    source={{ uri }}
                    style={{ width: 80, height: 80, borderRadius: 14, backgroundColor: '#1C1C1E' }}
                    resizeMode="cover"
                  />
                  <TouchableOpacity
                    onPress={() => setImages(p => p.filter((_, idx) => idx !== i))}
                    style={{
                      position: 'absolute', top: -6, right: -6,
                      width: 22, height: 22, borderRadius: 11,
                      backgroundColor: '#EF4444',
                      alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="close" size={12} color="#fff" />
                  </TouchableOpacity>
                  {i === 0 && (
                    <View style={{
                      position: 'absolute', bottom: 4, left: 4,
                      backgroundColor: 'rgba(0,0,0,0.6)',
                      borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2,
                    }}>
                      <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>COVER</Text>
                    </View>
                  )}
                </View>
              ))}
              {images.length < 5 && (
                <TouchableOpacity
                  onPress={pickImages}
                  style={{
                    width: 80, height: 80, borderRadius: 14,
                    backgroundColor: '#1C1C1E',
                    alignItems: 'center', justifyContent: 'center',
                    borderWidth: 1.5, borderColor: '#333', borderStyle: 'dashed',
                  }}
                >
                  <Ionicons name="camera-outline" size={22} color="#555" />
                  <Text style={{ color: '#555', fontSize: 9, fontWeight: '600', marginTop: 4 }}>
                    {images.length === 0 ? 'ADD PHOTO' : `${images.length}/5`}
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1,
          backgroundColor: '#F2F2F7',
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingTop: 24,
          paddingHorizontal: 16,
          paddingBottom: 48,
          gap: 16,
        }}>

          {/* Product Info */}
          <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
            <SectionLabel>{isRestaurant ? 'Item Info' : 'Product Info'}</SectionLabel>
            <Field label={isRestaurant ? 'Item Name *' : 'Product Name *'}>
              <TextInput
                style={INP}
                placeholder={isRestaurant ? 'e.g. Jollof Rice & Chicken' : 'e.g. Black T-Shirt'}
                placeholderTextColor="#C7C7CC"
                value={name}
                onChangeText={setName}
              />
            </Field>
            <Field label="Description">
              <TextInput
                style={[INP, { minHeight: 90, textAlignVertical: 'top', paddingTop: 13 }]}
                placeholder={isRestaurant ? 'Ingredients, portion size, spice level...' : 'Describe your product...'}
                placeholderTextColor="#C7C7CC"
                value={description}
                onChangeText={setDesc}
                multiline
                numberOfLines={4}
              />
            </Field>
          </View>

          {/* Pricing */}
          <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
            <SectionLabel>Pricing</SectionLabel>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Field label="Price *">
                  <View style={[INP, { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 0, paddingHorizontal: 14, paddingVertical: 13 }]}>
                    <Text style={{ color: '#8E8E93', fontSize: 14, fontWeight: '600' }}>₦</Text>
                    <TextInput
                      style={{ flex: 1, fontSize: 14, color: '#0D0D0D' }}
                      placeholder="0.00"
                      placeholderTextColor="#C7C7CC"
                      value={price}
                      onChangeText={setPrice}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Sale Price">
                  <View style={[INP, { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 0, paddingHorizontal: 14, paddingVertical: 13 }]}>
                    <Text style={{ color: '#8E8E93', fontSize: 14, fontWeight: '600' }}>₦</Text>
                    <TextInput
                      style={{ flex: 1, fontSize: 14, color: '#0D0D0D' }}
                      placeholder="Optional"
                      placeholderTextColor="#C7C7CC"
                      value={salePrice}
                      onChangeText={setSalePrice}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </Field>
              </View>
            </View>
            {salePrice.trim() && parseFloat(salePrice) >= parseFloat(price || '0') && (
              <View style={{
                backgroundColor: 'rgba(239,68,68,0.08)', borderRadius: 10, padding: 10,
                flexDirection: 'row', alignItems: 'center', gap: 8,
              }}>
                <Ionicons name="warning-outline" size={14} color="#EF4444" />
                <Text style={{ color: '#EF4444', fontSize: 12 }}>Sale price must be lower than the original price</Text>
              </View>
            )}
          </View>

          {!isRestaurant && (
            <>
          {/* Inventory */}
          <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
            <SectionLabel>Inventory</SectionLabel>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Field label="Stock Qty">
                <TextInput
                  style={INP}
                  placeholder="0"
                  placeholderTextColor="#C7C7CC"
                  value={stock}
                  onChangeText={setStock}
                  keyboardType="number-pad"
                />
              </Field>
              <Field label="SKU">
                <TextInput
                  style={INP}
                  placeholder="Optional"
                  placeholderTextColor="#C7C7CC"
                  value={sku}
                  onChangeText={setSku}
                  autoCapitalize="characters"
                />
              </Field>
            </View>
          </View>

            </>
          )}

          {isRestaurant && (
            <RestaurantItemFields
              prepTime={prepTime} onPrepTime={setPrepTime}
              dietaryTags={dietaryTags} onDietaryTags={setDietaryTags}
              modifierGroups={modifierGroups} onModifierGroups={setModifierGroups}
            />
          )}

          {/* Category */}
          {categories.length > 0 && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
              <SectionLabel>Category</SectionLabel>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[{ id: '', name: 'None' }, ...categories].map(cat => {
                  const active = cat.id === '' ? category === '' : category === cat.name;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setCategory(cat.id === '' ? '' : cat.name)}
                      style={{
                        paddingHorizontal: 14, paddingVertical: 8,
                        borderRadius: 20,
                        backgroundColor: active ? '#0D0D0D' : '#F2F2F7',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '600', color: active ? '#fff' : '#737373' }}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Toggles */}
          <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
            <View style={{
              flexDirection: 'row', alignItems: 'center',
              paddingHorizontal: 16, paddingVertical: 14,
              borderBottomWidth: 1, borderBottomColor: '#F2F2F7',
            }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '600' }}>Live (Visible in store)</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>{isRestaurant ? 'Customers can see and order this item' : 'Customers can see and buy this product'}</Text>
              </View>
              <Switch
                value={isActive}
                onValueChange={setActive}
                trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }}
                thumbColor="#fff"
              />
            </View>
            {isRestaurant && (
              <View style={{
                flexDirection: 'row', alignItems: 'center',
                paddingHorizontal: 16, paddingVertical: 14,
                borderBottomWidth: 1, borderBottomColor: '#F2F2F7',
              }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '600' }}>Sold out today</Text>
                  <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>Stays on the menu but can't be ordered</Text>
                </View>
                <Switch
                  value={isSoldOut}
                  onValueChange={setSoldOut}
                  trackColor={{ false: '#E5E5EA', true: '#EF4444' }}
                  thumbColor="#fff"
                />
              </View>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '600' }}>{isRestaurant ? 'Popular item' : 'Featured'}</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>{isRestaurant ? 'Show under Popular Items on your menu' : "Show in your store's featured section"}</Text>
              </View>
              <Switch
                value={isFeatured}
                onValueChange={setFeatured}
                trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }}
                thumbColor="#fff"
              />
            </View>
          </View>

          {!isRestaurant && (
            <>
          {/* Variants */}
          <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
            <View>
              <SectionLabel>Variants</SectionLabel>
              <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: -8, marginBottom: 14 }}>
                e.g. Size, Color — leave empty if none
              </Text>
            </View>
            {variantOptions.map((opt, optIdx) => (
              <View key={optIdx} style={{
                borderWidth: 1, borderColor: '#F2F2F7',
                borderRadius: 14, padding: 14, gap: 10,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '700' }}>{opt.name}</Text>
                  <TouchableOpacity onPress={() => removeOption(optIdx)}>
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {opt.values.map(val => (
                    <TouchableOpacity
                      key={val}
                      onPress={() => removeValue(optIdx, val)}
                      style={{
                        flexDirection: 'row', alignItems: 'center', gap: 5,
                        backgroundColor: '#EEF0FF',
                        paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
                      }}
                    >
                      <Text style={{ color: '#6B6CF4', fontSize: 12, fontWeight: '600' }}>{val}</Text>
                      <Ionicons name="close-circle" size={13} color="#6B6CF4" />
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    style={[INP, { flex: 1 }]}
                    value={newOptValues[optIdx] ?? ''}
                    onChangeText={v => setNewOptValues(p => ({ ...p, [optIdx]: v }))}
                    placeholder="Add value..."
                    placeholderTextColor="#C7C7CC"
                    onSubmitEditing={() => addValue(optIdx)}
                    returnKeyType="done"
                  />
                  <TouchableOpacity
                    onPress={() => addValue(optIdx)}
                    style={{
                      width: 46, height: 46, borderRadius: 12,
                      backgroundColor: '#EEF0FF',
                      alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="add" size={20} color="#6B6CF4" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                style={[INP, { flex: 1 }]}
                value={newOptName}
                onChangeText={setNewOptName}
                placeholder="Option name (e.g. Size)"
                placeholderTextColor="#C7C7CC"
                onSubmitEditing={addOption}
                returnKeyType="done"
              />
              <TouchableOpacity
                onPress={addOption}
                style={{
                  paddingHorizontal: 16, height: 46, borderRadius: 12,
                  backgroundColor: '#0D0D0D',
                  alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Variant combos */}
          {variants.length > 0 && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 12 }}>
              <SectionLabel>Variant Pricing & Stock</SectionLabel>
              {variants.map(v => (
                <View key={v.id} style={{
                  borderWidth: 1, borderColor: '#F2F2F7',
                  borderRadius: 14, padding: 14, gap: 10,
                }}>
                  <Text style={{ color: '#0D0D0D', fontSize: 12, fontWeight: '700' }}>
                    {Object.entries(v.options).map(([k, val]) => `${k}: ${val}`).join(' · ')}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Field label="Price (₦)">
                      <TextInput
                        style={INP}
                        value={v.price !== undefined ? String(v.price) : ''}
                        onChangeText={val => updateVariantField(v.id, 'price', val)}
                        placeholder="Base price"
                        placeholderTextColor="#C7C7CC"
                        keyboardType="decimal-pad"
                      />
                    </Field>
                    <Field label="Stock">
                      <TextInput
                        style={INP}
                        value={String(v.stock)}
                        onChangeText={val => updateVariantField(v.id, 'stock', val)}
                        keyboardType="number-pad"
                      />
                    </Field>
                  </View>
                </View>
              ))}
            </View>
          )}

            </>
          )}

          {/* Save button */}
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving || uploading}
            style={{
              backgroundColor: '#6B6CF4',
              borderRadius: 16, paddingVertical: 16,
              alignItems: 'center',
              shadowColor: '#6B6CF4',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.35, shadowRadius: 12,
              elevation: 8,
            }}
          >
            {saving || uploading
              ? <ActivityIndicator color="#fff" />
              : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Save Changes</Text>
            }
          </TouchableOpacity>

          {/* Delete product */}
          <TouchableOpacity
            onPress={handleDelete}
            disabled={deleting}
            style={{
              borderRadius: 16, paddingVertical: 16,
              alignItems: 'center',
              borderWidth: 1.5, borderColor: 'rgba(239,68,68,0.3)',
              backgroundColor: 'rgba(239,68,68,0.05)',
            }}
          >
            {deleting
              ? <ActivityIndicator color="#EF4444" />
              : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  <Text style={{ color: '#EF4444', fontSize: 15, fontWeight: '700' }}>Delete {noun}</Text>
                </View>
              )
            }
          </TouchableOpacity>

        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
