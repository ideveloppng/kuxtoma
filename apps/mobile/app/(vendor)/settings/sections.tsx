import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, updateStore,
  getCategories, getFashionCategories, getSalonCategories,
} from '../../../lib/firestore';
import type { Store, StoreSection, Category, FashionCategory, SalonCategory } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

function mkId() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

function buildDefaultSections(storeType: string): StoreSection[] {
  if (storeType === 'fashion') {
    return [
      { id: mkId(), title: 'Featured Styles',  type: 'featured_styles',  limit: 8 },
      { id: mkId(), title: 'New Styles',        type: 'new_styles',        limit: 8 },
      { id: mkId(), title: 'On Sale',           type: 'on_sale_styles',    limit: 8 },
    ];
  }
  if (storeType === 'salon') {
    return [
      { id: mkId(), title: 'Featured Services', type: 'featured_services', limit: 8 },
      { id: mkId(), title: 'New Services',       type: 'new_services',      limit: 8 },
      { id: mkId(), title: 'On Sale',            type: 'on_sale_services',  limit: 8 },
    ];
  }
  return [
    { id: mkId(), title: 'New Arrivals',      type: 'new_arrivals',  limit: 8 },
    { id: mkId(), title: 'Featured Products', type: 'featured',      limit: 8 },
    { id: mkId(), title: 'On Sale',           type: 'on_sale',       limit: 8 },
    { id: mkId(), title: 'Best Sellers',      type: 'best_sellers',  limit: 8 },
  ];
}

const PRODUCT_TYPES: { key: StoreSection['type']; label: string; icon: IoniconName; color: string; bg: string }[] = [
  { key: 'new_arrivals', label: 'New Arrivals',    icon: 'sparkles-outline',  color: '#6B6CF4', bg: '#EEF0FF' },
  { key: 'featured',     label: 'Featured',        icon: 'star-outline',      color: '#F59E0B', bg: '#FFF7ED' },
  { key: 'category',     label: 'By Category',     icon: 'grid-outline',      color: '#10B981', bg: '#ECFDF5' },
  { key: 'on_sale',      label: 'On Sale',          icon: 'pricetag-outline',  color: '#EF4444', bg: '#FEF2F2' },
  { key: 'best_sellers', label: 'Best Sellers',    icon: 'flame-outline',     color: '#F97316', bg: '#FFF7ED' },
];

const FASHION_TYPES: { key: StoreSection['type']; label: string; icon: IoniconName; color: string; bg: string; desc: string }[] = [
  { key: 'featured_styles', label: 'Featured Styles', icon: 'star-outline',     color: '#F59E0B', bg: '#FFF7ED', desc: 'Styles you have marked as Featured.' },
  { key: 'new_styles',      label: 'New Styles',      icon: 'sparkles-outline', color: '#6B6CF4', bg: '#EEF0FF', desc: 'Most recently added styles.' },
  { key: 'on_sale_styles',  label: 'On Sale',         icon: 'pricetag-outline', color: '#EF4444', bg: '#FEF2F2', desc: 'Styles with a sale price set.' },
  { key: 'category_styles', label: 'By Category',     icon: 'grid-outline',     color: '#10B981', bg: '#ECFDF5', desc: 'Styles from a specific category.' },
];

const SALON_TYPES: { key: StoreSection['type']; label: string; icon: IoniconName; color: string; bg: string; desc: string }[] = [
  { key: 'featured_services', label: 'Featured Services', icon: 'star-outline',     color: '#F59E0B', bg: '#FFF7ED', desc: 'Services you have marked as Featured.' },
  { key: 'new_services',      label: 'New Services',      icon: 'sparkles-outline', color: '#6B6CF4', bg: '#EEF0FF', desc: 'Most recently added services.' },
  { key: 'on_sale_services',  label: 'On Sale',           icon: 'pricetag-outline', color: '#EF4444', bg: '#FEF2F2', desc: 'Services with a sale price set.' },
  { key: 'category_services', label: 'By Category',       icon: 'grid-outline',     color: '#10B981', bg: '#ECFDF5', desc: 'Services from a specific category.' },
];

const LIMITS = [4, 6, 8, 12, 20];

const AUTO_TITLE: Partial<Record<StoreSection['type'], string>> = {
  featured_styles:    'Featured Styles',
  new_styles:         'New Styles',
  on_sale_styles:     'On Sale',
  category_styles:    'By Category',
  featured_services:  'Featured Services',
  new_services:       'New Services',
  on_sale_services:   'On Sale',
  category_services:  'By Category',
};

function uuid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

export default function SectionsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [fashionCategories, setFashionCategories] = useState<FashionCategory[]>([]);
  const [salonCategories, setSalonCategories] = useState<SalonCategory[]>([]);
  const [sections, setSections] = useState<StoreSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isFashion = store?.storeType === 'fashion';
  const isSalon   = store?.storeType === 'salon';
  const availableTypes = isFashion ? FASHION_TYPES : isSalon ? SALON_TYPES : PRODUCT_TYPES;
  const defaultType: StoreSection['type'] = isFashion ? 'featured_styles' : isSalon ? 'featured_services' : 'new_arrivals';

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStore(s);
      let existing = s.sections ?? [];
      if (existing.length === 0) {
        existing = buildDefaultSections(s.storeType ?? 'storefront');
        await updateStore(s.id, { sections: existing }).catch(() => {});
      }
      setSections(existing);
      const [cats, fashCats, salonCats] = await Promise.all([
        getCategories(s.id),
        getFashionCategories(s.id),
        getSalonCategories(s.id),
      ]);
      setCategories(cats);
      setFashionCategories(fashCats);
      setSalonCategories(salonCats);
      setLoading(false);
    }
    init();
  }, [user]);

  function addSection() {
    setSections(prev => [...prev, {
      id: uuid(),
      title: AUTO_TITLE[defaultType] ?? 'New Section',
      type: defaultType,
      limit: 8,
    }]);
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

  function updateSection(id: string, field: keyof StoreSection, value: StoreSection[typeof field]) {
    setSections(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  }

  async function handleSave() {
    if (!store) return;
    setSaving(true);
    try {
      await updateStore(store.id, { sections });
      Toast.show({ type: 'success', text1: 'Sections saved!' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save sections' });
    } finally {
      setSaving(false);
    }
  }

  const storeLabel = isFashion ? 'Fashion' : isSalon ? 'Salon' : 'Settings';
  const screenTitle = isFashion ? 'Style Sections' : isSalon ? 'Service Sections' : 'Store Sections';

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>

        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>
                  {storeLabel}
                </Text>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>
                  {screenTitle}
                </Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>
                  {sections.length} section{sections.length !== 1 ? 's' : ''} on your storefront
                </Text>
              </View>
              <TouchableOpacity
                onPress={addSection}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#6B6CF4', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 }}
              >
                <Ionicons name="add" size={16} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 12,
        }}>

          {/* Info banner */}
          {(isFashion || isSalon) && (
            <View style={{ backgroundColor: '#EEF0FF', borderRadius: 14, padding: 14, flexDirection: 'row', gap: 10 }}>
              <Ionicons name="information-circle-outline" size={18} color="#6B6CF4" style={{ marginTop: 1 }} />
              <Text style={{ flex: 1, color: '#6B6CF4', fontSize: 12, lineHeight: 18 }}>
                {isFashion
                  ? 'Style sections group and highlight your styles on the fashion storefront homepage.'
                  : 'Service sections group and highlight your services on the salon storefront homepage.'}
              </Text>
            </View>
          )}

          {sections.length === 0 ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: isFashion ? '#FFF7ED' : isSalon ? '#ECFDF5' : '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                <Ionicons name={isFashion ? 'shirt-outline' : isSalon ? 'cut-outline' : 'grid-outline'} size={24} color={isFashion ? '#F59E0B' : isSalon ? '#10B981' : '#6B6CF4'} />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>No sections yet</Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center', lineHeight: 20 }}>
                Tap "Add" to create sections for your storefront homepage.
              </Text>
            </View>
          ) : (
            sections.map((section, i) => {
              const typeCfg = availableTypes.find(t => t.key === section.type) ?? availableTypes[0];
              const needsCategory = section.type === 'category' || section.type === 'category_styles' || section.type === 'category_services';
              const catSource = section.type === 'category_styles' ? fashionCategories
                : section.type === 'category_services' ? salonCategories
                : categories;

              return (
                <View key={section.id} style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>

                  {/* Header row */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                      <Text style={{ color: '#8E8E93', fontSize: 12, fontWeight: '800' }}>{i + 1}</Text>
                    </View>
                    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: typeCfg.bg, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={typeCfg.icon} size={15} color={typeCfg.color} />
                      </View>
                      <View>
                        <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>{section.title || typeCfg.label}</Text>
                        <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 1 }}>
                          {typeCfg.label}{section.category ? ` · ${section.category}` : ''}
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <TouchableOpacity
                        onPress={() => moveUp(i)} disabled={i === 0}
                        style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', opacity: i === 0 ? 0.35 : 1 }}
                      >
                        <Ionicons name="chevron-up" size={16} color="#0D0D0D" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => moveDown(i)} disabled={i === sections.length - 1}
                        style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', opacity: i === sections.length - 1 ? 0.35 : 1 }}
                      >
                        <Ionicons name="chevron-down" size={16} color="#0D0D0D" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => removeSection(section.id)}
                        style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: 'rgba(239,68,68,0.08)', alignItems: 'center', justifyContent: 'center', marginLeft: 4 }}
                      >
                        <Ionicons name="trash-outline" size={15} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Type picker */}
                  <View style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 }}>
                    <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 10 }}>Section Type</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {availableTypes.map(t => {
                        const active = section.type === t.key;
                        return (
                          <TouchableOpacity
                            key={t.key as string}
                            onPress={() => {
                              updateSection(section.id, 'type', t.key);
                              updateSection(section.id, 'title', AUTO_TITLE[t.key] ?? t.label);
                              updateSection(section.id, 'category', '');
                            }}
                            style={{
                              flexDirection: 'row', alignItems: 'center', gap: 6,
                              paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10,
                              backgroundColor: active ? t.bg : '#F2F2F7',
                              borderWidth: active ? 1.5 : 0,
                              borderColor: active ? t.color + '66' : 'transparent',
                            }}
                          >
                            <Ionicons name={t.icon} size={13} color={active ? t.color : '#737373'} />
                            <Text style={{ fontSize: 12, fontWeight: active ? '700' : '500', color: active ? t.color : '#737373' }}>
                              {t.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    {'desc' in typeCfg && (
                      <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 8, lineHeight: 16 }}>
                        {(typeCfg as { desc: string }).desc}
                      </Text>
                    )}
                  </View>

                  {/* Category picker */}
                  {needsCategory && (
                    <View style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 }}>
                      <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 10 }}>Category</Text>
                      {catSource.length === 0 ? (
                        <Text style={{ color: '#C7C7CC', fontSize: 12 }}>
                          {section.type === 'category_styles'
                            ? 'No categories — add them in Fashion → Categories first.'
                            : section.type === 'category_services'
                            ? 'No categories — add them in Salon → Categories first.'
                            : 'No categories — add some in the Categories page first.'}
                        </Text>
                      ) : (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                          {catSource.map(cat => {
                            const active = section.category === cat.name;
                            return (
                              <TouchableOpacity
                                key={cat.id}
                                onPress={() => {
                                  updateSection(section.id, 'category', cat.name);
                                  updateSection(section.id, 'title', cat.name);
                                }}
                                style={{
                                  paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10,
                                  backgroundColor: active ? '#10B981' : '#F2F2F7',
                                }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: active ? '700' : '500', color: active ? '#fff' : '#737373' }}>
                                  {cat.name}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  )}

                  {/* Display limit picker */}
                  <View style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 }}>
                    <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 10 }}>
                      {isFashion ? 'Styles shown' : isSalon ? 'Services shown' : 'Display Limit'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {LIMITS.map(l => {
                        const active = section.limit === l;
                        return (
                          <TouchableOpacity
                            key={l}
                            onPress={() => updateSection(section.id, 'limit', l)}
                            style={{
                              width: 44, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                              backgroundColor: active ? '#6B6CF4' : '#F2F2F7',
                            }}
                          >
                            <Text style={{ fontSize: 13, fontWeight: '700', color: active ? '#fff' : '#737373' }}>{l}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                </View>
              );
            })
          )}

          {/* Save */}
          {sections.length > 0 && (
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={{ backgroundColor: '#6B6CF4', borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: saving ? 0.6 : 1, marginTop: 8 }}
            >
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{saving ? 'Saving…' : 'Save Sections'}</Text>
            </TouchableOpacity>
          )}

        </View>
      </ScrollView>
    </View>
  );
}
