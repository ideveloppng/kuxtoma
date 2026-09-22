import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getCategories, createCategory, updateCategory, deleteCategory } from '../../lib/firestore';
import type { Category } from '@kuxtoma/core';
import { Spinner } from '../../components/ui';
import Toast from 'react-native-toast-message';

const INP = {
  flex: 1,
  borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12,
  paddingHorizontal: 14, paddingVertical: 13,
  fontSize: 14, color: '#0D0D0D', backgroundColor: '#fff',
} as const;

export default function CategoriesScreen() {
  const { user } = useAuth();
  const router   = useRouter();
  const [storeId, setStoreId]       = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading]       = useState(true);
  const [newName, setNewName]       = useState('');
  const [adding, setAdding]         = useState(false);
  const [editingId, setEditingId]   = useState<string | null>(null);
  const [editingName, setEditName]  = useState('');
  const [savingEditId, setSavingEditId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState('');
  const [isRestaurant, setIsRestaurant] = useState(false);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setIsRestaurant(s.storeType === 'restaurant');
      setCategories(await getCategories(s.id));
      setLoading(false);
    }
    init();
  }, [user]);

  async function handleAdd() {
    if (!newName.trim() || !storeId) return;
    setAdding(true);
    try {
      const id = await createCategory(storeId, newName.trim());
      setCategories(p => [...p, { id, name: newName.trim() } as Category]);
      setNewName('');
      Toast.show({ type: 'success', text1: 'Category created' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to create category' });
    } finally { setAdding(false); }
  }

  async function handleUpdate(cat: Category) {
    if (!editingName.trim() || !storeId || savingEditId) return;
    setSavingEditId(cat.id);
    try {
      await updateCategory(storeId, cat.id, editingName.trim());
      setCategories(p => p.map(c => c.id === cat.id ? { ...c, name: editingName.trim() } : c));
      setEditingId(null);
      Toast.show({ type: 'success', text1: 'Category updated' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update category' });
    } finally {
      setSavingEditId(null);
    }
  }

  async function handleDelete(cat: Category) {
    Alert.alert('Delete Category', `Delete "${cat.name}"? ${isRestaurant ? 'Items' : 'Products'} in this category won't be affected.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          setDeletingId(cat.id);
          try {
            await deleteCategory(storeId, cat.id);
            setCategories(p => p.filter(c => c.id !== cat.id));
            Toast.show({ type: 'success', text1: 'Category deleted' });
          } catch {
            Toast.show({ type: 'error', text1: 'Failed to delete category' });
          } finally {
            setDeletingId('');
          }
        },
      },
    ]);
  }

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>

        {/* Dark header */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Categories</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>{isRestaurant ? 'Organise your menu' : 'Organise your product catalog'}</Text>
              </View>
              <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: '#1C1C1E' }}>
                <Text style={{ color: '#8E8E93', fontSize: 12, fontWeight: '700' }}>{categories.length}</Text>
              </View>
            </View>

            {/* Add category input */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput
                style={[INP, { backgroundColor: '#1C1C1E', borderColor: '#2C2C2E', color: '#fff' }]}
                placeholder={isRestaurant ? 'e.g. Starters, Rice Dishes, Drinks...' : 'New category name...'}
                placeholderTextColor="#555"
                value={newName}
                onChangeText={setNewName}
                onSubmitEditing={handleAdd}
                returnKeyType="done"
              />
              <TouchableOpacity
                onPress={handleAdd}
                disabled={adding || !newName.trim()}
                style={{
                  paddingHorizontal: 18, borderRadius: 12,
                  backgroundColor: newName.trim() ? '#6B6CF4' : '#2C2C2E',
                  alignItems: 'center', justifyContent: 'center',
                }}
              >
                {adding
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Ionicons name="add" size={22} color={newName.trim() ? '#fff' : '#555'} />
                }
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>

        {/* Light body */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 24, paddingHorizontal: 16, paddingBottom: 48, gap: 10,
        }}>

          {categories.length === 0 ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center' }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                <Ionicons name="grid-outline" size={22} color="#8E8E93" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>No categories yet</Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center' }}>
                Add categories above to organise your products.
              </Text>
            </View>
          ) : (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
              {categories.map((cat, i) => (
                <View
                  key={cat.id}
                  style={{
                    borderBottomWidth: i < categories.length - 1 ? 1 : 0,
                    borderBottomColor: '#F2F2F7',
                  }}
                >
                  {editingId === cat.id ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 10 }}>
                      <TextInput
                        style={[INP, { flex: 1 }]}
                        value={editingName}
                        onChangeText={setEditName}
                        autoFocus
                        onSubmitEditing={() => handleUpdate(cat)}
                        returnKeyType="done"
                      />
                      <TouchableOpacity
                        onPress={() => handleUpdate(cat)}
                        disabled={savingEditId === cat.id}
                        style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: '#6B6CF4', alignItems: 'center', justifyContent: 'center', opacity: savingEditId === cat.id ? 0.5 : 1 }}
                      >
                        {savingEditId === cat.id
                          ? <ActivityIndicator size="small" color="#fff" />
                          : <Ionicons name="checkmark" size={18} color="#fff" />}
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setEditingId(null)}
                        disabled={savingEditId === cat.id}
                        style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', opacity: savingEditId === cat.id ? 0.5 : 1 }}
                      >
                        <Ionicons name="close" size={18} color="#8E8E93" />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16 }}>
                      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                        <Ionicons name="folder-outline" size={16} color="#6B6CF4" />
                      </View>
                      <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: '#0D0D0D' }}>{cat.name}</Text>
                      <TouchableOpacity
                        onPress={() => { setEditingId(cat.id); setEditName(cat.name); }}
                        style={{ padding: 8, marginRight: 4 }}
                      >
                        <Ionicons name="create-outline" size={18} color="#8E8E93" />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDelete(cat)} disabled={deletingId === cat.id} style={{ padding: 8, opacity: deletingId === cat.id ? 0.4 : 1 }}>
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
