import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore, getCategories } from '../../../lib/firestore';
import type { Store, StoreSection, Category } from '@kuxtoma/core';
import { Card, Button, Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

const SECTION_TYPES: { key: StoreSection['type']; label: string }[] = [
  { key: 'new_arrivals', label: 'New Arrivals' },
  { key: 'featured', label: 'Featured' },
  { key: 'category', label: 'By Category' },
  { key: 'on_sale', label: 'On Sale' },
  { key: 'best_sellers', label: 'Best Sellers' },
];

const LIMITS = [4, 6, 8, 12, 20];

function uuid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

export default function SectionsScreen() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStore(s);
      setSections(s.sections ?? []);
      const cats = await getCategories(s.id);
      setCategories(cats);
      setLoading(false);
    }
    init();
  }, [user]);

  function addSection() {
    setSections(prev => [...prev, { id: uuid(), title: 'New Section', type: 'new_arrivals', limit: 8 }]);
  }

  function removeSection(id: string) {
    Alert.alert('Remove Section', 'Remove this section from your storefront?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => setSections(prev => prev.filter(s => s.id !== id)) },
    ]);
  }

  function moveUp(i: number) {
    if (i === 0) return;
    setSections(prev => {
      const next = [...prev];
      [next[i - 1], next[i]] = [next[i], next[i - 1]];
      return next;
    });
  }

  function moveDown(i: number) {
    setSections(prev => {
      if (i >= prev.length - 1) return prev;
      const next = [...prev];
      [next[i], next[i + 1]] = [next[i + 1], next[i]];
      return next;
    });
  }

  function updateSection(id: string, field: keyof StoreSection, value: any) {
    setSections(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  }

  async function handleSave() {
    if (!store) return;
    setSaving(true);
    try {
      await updateStore(store.id, { sections });
      Toast.show({ type: 'success', text1: 'Sections saved' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 60 }}>
        <TouchableOpacity onPress={addSection} className="bg-[#0A0A0A] py-3.5 items-center mb-2">
          <Text className="text-[11px] font-bold uppercase tracking-widest text-white">+ Add Section</Text>
        </TouchableOpacity>

        {sections.map((section, i) => (
          <Card key={section.id} className="p-4">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row gap-2">
                <TouchableOpacity onPress={() => moveUp(i)} disabled={i === 0}>
                  <Ionicons name="chevron-up" size={18} color={i === 0 ? '#CCCCCC' : '#737373'} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => moveDown(i)} disabled={i === sections.length - 1}>
                  <Ionicons name="chevron-down" size={18} color={i === sections.length - 1 ? '#CCCCCC' : '#737373'} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={() => removeSection(section.id)}>
                <Ionicons name="trash-outline" size={18} color="#ef4444" />
              </TouchableOpacity>
            </View>

            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Type</Text>
            <View className="flex-row flex-wrap gap-1.5 mb-3">
              {SECTION_TYPES.map(t => (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => updateSection(section.id, 'type', t.key)}
                  className={`px-2.5 py-1.5 border ${section.type === t.key ? 'bg-[#0A0A0A] border-[#0A0A0A]' : 'border-[#E5E5E5]'}`}
                >
                  <Text className={`text-[9px] font-bold uppercase tracking-widest ${section.type === t.key ? 'text-white' : 'text-[#737373]'}`}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {section.type === 'category' && (
              <>
                <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Category</Text>
                <View className="flex-row flex-wrap gap-1.5 mb-3">
                  {categories.map(cat => (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => updateSection(section.id, 'category', cat.name)}
                      className={`px-2.5 py-1.5 border ${section.category === cat.name ? 'bg-[#0A0A0A] border-[#0A0A0A]' : 'border-[#E5E5E5]'}`}
                    >
                      <Text className={`text-[9px] font-bold uppercase tracking-widest ${section.category === cat.name ? 'text-white' : 'text-[#737373]'}`}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Display Limit</Text>
            <View className="flex-row gap-1.5">
              {LIMITS.map(l => (
                <TouchableOpacity
                  key={l}
                  onPress={() => updateSection(section.id, 'limit', l)}
                  className={`px-3 py-1.5 border ${section.limit === l ? 'bg-[#0A0A0A] border-[#0A0A0A]' : 'border-[#E5E5E5]'}`}
                >
                  <Text className={`text-[10px] font-bold ${section.limit === l ? 'text-white' : 'text-[#737373]'}`}>{l}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Card>
        ))}

        <Button onPress={handleSave} loading={saving}>Save Sections</Button>
      </ScrollView>
    </SafeAreaView>
  );
}
