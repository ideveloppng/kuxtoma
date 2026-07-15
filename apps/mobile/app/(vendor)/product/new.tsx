import { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Image, Alert,
  TextInput, Switch, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, getCategories, createProduct,
  uploadImage,
} from '../../../lib/firestore';
import type { Category, ProductVariantOption, ProductVariant } from '@kuxtoma/core';
import { Card, Button, Input } from '../../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

function uuid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function buildVariantCombos(
  options: ProductVariantOption[],
  existing: ProductVariant[]
): ProductVariant[] {
  if (!options.length || options.some(o => !o.values.length)) return [];
  const axes = options.map(o => o.values.map(v => ({ [o.name]: v })));
  let combos: Record<string, string>[] = [{}];
  for (const axis of axes) {
    combos = combos.flatMap(c => axis.map(v => ({ ...c, ...v })));
  }
  return combos.map(opts => {
    const key = JSON.stringify(opts);
    const ex = existing.find(e => JSON.stringify(e.options) === key);
    return ex ?? { id: uuid(), options: opts, stock: 0 };
  });
}

export default function NewProductScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [storeId, setStoreId] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Basic fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [stock, setStock] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);

  // Variants
  const [variantOptions, setVariantOptions] = useState<ProductVariantOption[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [newOptionName, setNewOptionName] = useState('');
  const [newOptionValues, setNewOptionValues] = useState<Record<number, string>>({});

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) return;
      setStoreId(s.id);
      const cats = await getCategories(s.id);
      setCategories(cats);
    }
    init();
  }, [user]);

  async function pickImages() {
    if (images.length >= 5) {
      Toast.show({ type: 'error', text1: 'Maximum 5 images allowed' });
      return;
    }
    Alert.alert('Add Image', 'Choose source', [
      {
        text: 'Camera', onPress: async () => {
          const { status } = await ImagePicker.requestCameraPermissionsAsync();
          if (status !== 'granted') { Toast.show({ type: 'error', text1: 'Camera permission required' }); return; }
          const result = await ImagePicker.launchCameraAsync({ quality: 0.8, aspect: [1, 1] });
          if (!result.canceled) setImages(prev => [...prev, result.assets[0].uri].slice(0, 5));
        },
      },
      {
        text: 'Library', onPress: async () => {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') { Toast.show({ type: 'error', text1: 'Photo library permission required' }); return; }
          const result = await ImagePicker.launchImageLibraryAsync({
            quality: 0.8, aspect: [1, 1],
            allowsMultipleSelection: true,
            selectionLimit: 5 - images.length,
          });
          if (!result.canceled) setImages(prev => [...prev, ...result.assets.map(a => a.uri)].slice(0, 5));
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function addVariantOption() {
    if (!newOptionName.trim()) return;
    const updated = [...variantOptions, { name: newOptionName.trim(), values: [] }];
    setVariantOptions(updated);
    setNewOptionName('');
    setVariants(buildVariantCombos(updated, variants));
  }

  function removeVariantOption(i: number) {
    const updated = variantOptions.filter((_, idx) => idx !== i);
    setVariantOptions(updated);
    setVariants(buildVariantCombos(updated, variants));
  }

  function addValueToOption(optIdx: number) {
    const val = (newOptionValues[optIdx] ?? '').trim();
    if (!val) return;
    if (variantOptions[optIdx].values.includes(val)) return;
    const updated = variantOptions.map((o, i) =>
      i === optIdx ? { ...o, values: [...o.values, val] } : o
    );
    setVariantOptions(updated);
    setNewOptionValues(prev => ({ ...prev, [optIdx]: '' }));
    setVariants(buildVariantCombos(updated, variants));
  }

  function removeValueFromOption(optIdx: number, val: string) {
    const updated = variantOptions.map((o, i) =>
      i === optIdx ? { ...o, values: o.values.filter(v => v !== val) } : o
    );
    setVariantOptions(updated);
    setVariants(buildVariantCombos(updated, variants));
  }

  function updateVariant(id: string, field: 'stock' | 'price', value: string) {
    setVariants(prev => prev.map(v =>
      v.id === id ? { ...v, [field]: value === '' ? (field === 'stock' ? 0 : undefined) : parseFloat(value) } : v
    ));
  }

  async function handleSave() {
    if (!name.trim()) { Toast.show({ type: 'error', text1: 'Product name is required' }); return; }
    if (!price.trim() || isNaN(parseFloat(price))) { Toast.show({ type: 'error', text1: 'Valid price is required' }); return; }
    if (!storeId) return;

    setSaving(true);
    try {
      let imageUrls: string[] = [];
      if (images.length) {
        setUploading(true);
        imageUrls = await Promise.all(
          images.map((uri, i) => uploadImage(uri, `stores/${storeId}/products/${uuid()}_${i}.jpg`))
        );
        setUploading(false);
      }

      await createProduct({
        storeId,
        name: name.trim(),
        description: description.trim(),
        price: parseFloat(price),
        salePrice: salePrice.trim() ? parseFloat(salePrice) : undefined,
        stock: stock.trim() ? parseInt(stock, 10) : 0,
        sku: sku.trim() || undefined,
        category: category || undefined,
        isFeatured,
        isActive: true,
        imageUrls,
        variantOptions: variantOptions.length ? variantOptions : undefined,
        variants: variants.length ? variants : undefined,
      } as any);

      Toast.show({ type: 'success', text1: 'Product created' });
      router.back();
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Failed to create product' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>

        {/* Images */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">
            Images ({images.length}/5)
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {images.map((uri, i) => (
              <View key={i} className="relative">
                <Image source={{ uri }} className="w-20 h-20 bg-[#F5F5F5]" />
                <TouchableOpacity
                  onPress={() => setImages(prev => prev.filter((_, idx) => idx !== i))}
                  className="absolute -top-2 -right-2 bg-red-500 w-5 h-5 rounded-full items-center justify-center"
                >
                  <Ionicons name="close" size={12} color="#fff" />
                </TouchableOpacity>
              </View>
            ))}
            {images.length < 5 && (
              <TouchableOpacity
                onPress={pickImages}
                className="w-20 h-20 bg-[#F0F0F0] items-center justify-center border border-dashed border-[#CCCCCC]"
              >
                <Ionicons name="add" size={24} color="#AAAAAA" />
              </TouchableOpacity>
            )}
          </View>
        </Card>

        {/* Basic info */}
        <Card className="p-4 gap-3">
          <Input label="Product Name *" value={name} onChangeText={setName} placeholder="e.g. Black T-Shirt" />
          <Input
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Describe your product..."
            multiline
            numberOfLines={4}
          />
        </Card>

        {/* Pricing */}
        <Card className="p-4 gap-3">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Pricing</Text>
          <Input label="Price *" value={price} onChangeText={setPrice} placeholder="0.00" keyboardType="decimal-pad" prefix="₦" />
          <Input label="Sale Price" value={salePrice} onChangeText={setSalePrice} placeholder="Optional" keyboardType="decimal-pad" prefix="₦" />
        </Card>

        {/* Inventory */}
        <Card className="p-4 gap-3">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Inventory</Text>
          <Input label="Stock Quantity — optional" value={stock} onChangeText={setStock} placeholder="0" keyboardType="number-pad" />
          <Input label="SKU" value={sku} onChangeText={setSku} placeholder="Optional" />
        </Card>

        {/* Category */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Category</Text>
          <View className="flex-row flex-wrap gap-2">
            <TouchableOpacity
              onPress={() => setCategory('')}
              className={`px-3 py-1.5 border ${category === '' ? 'bg-[#0A0A0A] border-[#0A0A0A]' : 'border-[#E5E5E5]'}`}
            >
              <Text className={`text-[10px] font-bold uppercase tracking-widest ${category === '' ? 'text-white' : 'text-[#737373]'}`}>
                None
              </Text>
            </TouchableOpacity>
            {categories.map(cat => (
              <TouchableOpacity
                key={cat.id}
                onPress={() => setCategory(cat.name)}
                className={`px-3 py-1.5 border ${category === cat.name ? 'bg-[#0A0A0A] border-[#0A0A0A]' : 'border-[#E5E5E5]'}`}
              >
                <Text className={`text-[10px] font-bold uppercase tracking-widest ${category === cat.name ? 'text-white' : 'text-[#737373]'}`}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* Featured toggle */}
        <Card className="p-4 flex-row items-center justify-between">
          <View>
            <Text className="text-sm font-bold text-[#0A0A0A]">Featured Product</Text>
            <Text className="text-[11px] text-[#737373]">Show in featured section of your store</Text>
          </View>
          <Switch
            value={isFeatured}
            onValueChange={setIsFeatured}
            trackColor={{ false: '#E5E5E5', true: '#0A0A0A' }}
            thumbColor="#fff"
          />
        </Card>

        {/* Variants */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">
            Variants (optional)
          </Text>
          {variantOptions.map((opt, optIdx) => (
            <View key={optIdx} className="mb-4 border border-[#E5E5E5] p-3">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-sm font-bold text-[#0A0A0A]">{opt.name}</Text>
                <TouchableOpacity onPress={() => removeVariantOption(optIdx)}>
                  <Ionicons name="trash-outline" size={16} color="#ef4444" />
                </TouchableOpacity>
              </View>
              <View className="flex-row flex-wrap gap-1.5 mb-2">
                {opt.values.map(val => (
                  <TouchableOpacity
                    key={val}
                    onPress={() => removeValueFromOption(optIdx, val)}
                    className="flex-row items-center bg-[#F0F0F0] px-2 py-1 gap-1"
                  >
                    <Text className="text-[10px] font-bold text-[#0A0A0A]">{val}</Text>
                    <Ionicons name="close" size={10} color="#AAAAAA" />
                  </TouchableOpacity>
                ))}
              </View>
              <View className="flex-row gap-2">
                <TextInput
                  value={newOptionValues[optIdx] ?? ''}
                  onChangeText={val => setNewOptionValues(prev => ({ ...prev, [optIdx]: val }))}
                  placeholder="Add value..."
                  className="flex-1 border border-[#E5E5E5] px-3 py-2 text-sm text-[#0A0A0A]"
                  onSubmitEditing={() => addValueToOption(optIdx)}
                />
                <TouchableOpacity
                  onPress={() => addValueToOption(optIdx)}
                  className="bg-[#F0F0F0] px-3 py-2 justify-center"
                >
                  <Ionicons name="add" size={18} color="#0A0A0A" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
          <View className="flex-row gap-2 mb-2">
            <TextInput
              value={newOptionName}
              onChangeText={setNewOptionName}
              placeholder="Option name (e.g. Size)"
              className="flex-1 border border-[#E5E5E5] px-3 py-2 text-sm text-[#0A0A0A]"
              onSubmitEditing={addVariantOption}
            />
            <TouchableOpacity onPress={addVariantOption} className="bg-[#0A0A0A] px-3 py-2 justify-center">
              <Text className="text-[10px] font-bold uppercase tracking-widest text-white">Add</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Variant combos */}
        {variants.length > 0 && (
          <Card className="p-4">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">
              Variant Pricing & Stock
            </Text>
            {variants.map((v) => (
              <View key={v.id} className="mb-3 border border-[#E5E5E5] p-3">
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-2">
                  {Object.entries(v.options).map(([k, val]) => `${k}: ${val}`).join(' · ')}
                </Text>
                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Price (₦)</Text>
                    <TextInput
                      value={v.price !== undefined ? String(v.price) : ''}
                      onChangeText={val => updateVariant(v.id, 'price', val)}
                      placeholder="Base price"
                      keyboardType="decimal-pad"
                      className="border border-[#E5E5E5] px-3 py-2 text-sm text-[#0A0A0A]"
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Stock</Text>
                    <TextInput
                      value={String(v.stock)}
                      onChangeText={val => updateVariant(v.id, 'stock', val)}
                      keyboardType="number-pad"
                      className="border border-[#E5E5E5] px-3 py-2 text-sm text-[#0A0A0A]"
                    />
                  </View>
                </View>
              </View>
            ))}
          </Card>
        )}

        <Button onPress={handleSave} loading={saving || uploading}>
          {uploading ? 'Uploading images...' : 'Create Product'}
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
