import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, Alert, Modal, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, getFashionCategories,
  createFashionCategory, updateFashionCategory, deleteFashionCategory,
} from '../../../lib/firestore';
import type { FashionCategory } from '@kuxtoma/core';

export default function FashionCategoriesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [categories, setCategories] = useState<FashionCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [saving, setSaving] = useState('');
  const [deleting, setDeleting] = useState('');

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setCategories(await getFashionCategories(s.id));
      setLoading(false);
    });
  }, [user]));

  async function handleAdd() {
    const name = newName.trim();
    if (!name) return;
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      Toast.show({ type: 'error', text1: 'Category already exists' });
      return;
    }
    setAdding(true);
    try {
      const id = await createFashionCategory(storeId, name);
      setCategories((prev) => [...prev, { id, storeId, name } as FashionCategory]);
      setNewName('');
      Toast.show({ type: 'success', text1: 'Category added' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to add category' });
    } finally {
      setAdding(false);
    }
  }

  async function handleSaveEdit(id: string) {
    const name = editName.trim();
    if (!name) return;
    setSaving(id);
    try {
      await updateFashionCategory(storeId, id, name);
      setCategories((prev) => prev.map((c) => c.id === id ? { ...c, name } : c));
      setEditingId(null);
      Toast.show({ type: 'success', text1: 'Category updated' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update' });
    } finally {
      setSaving('');
    }
  }

  function confirmDelete(cat: FashionCategory) {
    Alert.alert('Delete Category', `Delete "${cat.name}"? Styles using this category won't be affected.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          setDeleting(cat.id);
          try {
            await deleteFashionCategory(storeId, cat.id);
            setCategories((prev) => prev.filter((c) => c.id !== cat.id));
            Toast.show({ type: 'success', text1: 'Category deleted' });
          } finally {
            setDeleting('');
          }
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity onPress={() => router.back()} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </TouchableOpacity>
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Fashion</Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Categories</Text>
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

            {/* Add form */}
            <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#0D0D0D', marginBottom: 10 }}>Add Category</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TextInput
                  style={{
                    flex: 1, borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12,
                    backgroundColor: '#F9F9F9', paddingHorizontal: 14, paddingVertical: 12,
                    fontSize: 15, color: '#0D0D0D',
                  }}
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="e.g. Ankara, Lace, Aso-oke…"
                  placeholderTextColor="#C7C7CC"
                  onSubmitEditing={handleAdd}
                  returnKeyType="done"
                />
                <TouchableOpacity
                  onPress={handleAdd}
                  disabled={adding || !newName.trim()}
                  style={{ backgroundColor: '#6B6CF4', paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: adding || !newName.trim() ? 0.5 : 1 }}
                >
                  {adding ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Add</Text>}
                </TouchableOpacity>
              </View>
            </View>

            {/* Category list */}
            {categories.length === 0 ? (
              <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 36, alignItems: 'center' }}>
                <Ionicons name="grid-outline" size={40} color="#C7C7CC" />
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#0D0D0D', marginTop: 14, marginBottom: 6 }}>No categories yet</Text>
                <Text style={{ fontSize: 13, color: '#8E8E93', textAlign: 'center', lineHeight: 20 }}>
                  Add categories to organise your styles and power category sections on your storefront.
                </Text>
              </View>
            ) : (
              <View style={{ backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden' }}>
                {categories.map((cat, i) => (
                  <View key={cat.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: '#F2F2F7' }}>
                    {editingId === cat.id ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 }}>
                        <TextInput
                          style={{
                            flex: 1, borderWidth: 1, borderColor: '#6B6CF4', borderRadius: 10,
                            backgroundColor: '#F9F9F9', paddingHorizontal: 12, paddingVertical: 10,
                            fontSize: 15, color: '#0D0D0D',
                          }}
                          value={editName}
                          onChangeText={setEditName}
                          autoFocus
                          onSubmitEditing={() => handleSaveEdit(cat.id)}
                          returnKeyType="done"
                        />
                        <TouchableOpacity onPress={() => handleSaveEdit(cat.id)} disabled={saving === cat.id} style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#6B6CF4', opacity: saving === cat.id ? 0.5 : 1 }}>
                          {saving === cat.id ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text>}
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setEditingId(null)} style={{ padding: 8 }}>
                          <Ionicons name="close" size={20} color="#8E8E93" />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 }}>
                        <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: '#0D0D0D' }}>{cat.name}</Text>
                        <TouchableOpacity onPress={() => { setEditingId(cat.id); setEditName(cat.name); }} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F2F2F7', marginRight: 8 }}>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#0D0D0D' }}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => confirmDelete(cat)} disabled={deleting === cat.id} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#FEF2F2', opacity: deleting === cat.id ? 0.5 : 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#EF4444' }}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        )}
      </View>
      </KeyboardAvoidingView>
    </View>
  );
}
