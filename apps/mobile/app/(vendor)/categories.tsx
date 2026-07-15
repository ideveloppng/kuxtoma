import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  getStoreByVendorId, getCategories, createCategory, updateCategory, deleteCategory,
} from '../../lib/firestore';
import type { Category } from '@kuxtoma/core';
import { Card, Spinner, EmptyState, Button } from '../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function CategoriesScreen() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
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
      setCategories(prev => [...prev, { id, name: newName.trim() } as Category]);
      setNewName('');
      Toast.show({ type: 'success', text1: 'Category created' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to create category' });
    } finally {
      setAdding(false);
    }
  }

  async function handleUpdate(cat: Category) {
    if (!editingName.trim() || !storeId) return;
    try {
      await updateCategory(storeId, cat.id, editingName.trim());
      setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, name: editingName.trim() } : c));
      setEditingId(null);
      Toast.show({ type: 'success', text1: 'Category updated' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update category' });
    }
  }

  async function handleDelete(cat: Category) {
    Alert.alert('Delete Category', `Delete "${cat.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await deleteCategory(storeId, cat.id);
            setCategories(prev => prev.filter(c => c.id !== cat.id));
            Toast.show({ type: 'success', text1: 'Category deleted' });
          } catch {
            Toast.show({ type: 'error', text1: 'Failed to delete category' });
          }
        },
      },
    ]);
  }

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <FlatList
        data={categories}
        keyExtractor={c => c.id}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
        ListHeaderComponent={
          <Card className="p-4 mb-2">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">
              New Category
            </Text>
            <View className="flex-row gap-2">
              <TextInput
                value={newName}
                onChangeText={setNewName}
                placeholder="Category name"
                className="flex-1 border border-[#E5E5E5] px-3 py-2.5 text-sm text-[#0A0A0A]"
                onSubmitEditing={handleAdd}
              />
              <TouchableOpacity
                onPress={handleAdd}
                disabled={adding || !newName.trim()}
                className="bg-[#0A0A0A] px-4 py-2.5 justify-center"
              >
                <Text className="text-[10px] font-bold uppercase tracking-widest text-white">Add</Text>
              </TouchableOpacity>
            </View>
          </Card>
        }
        ListEmptyComponent={<EmptyState title="No categories" description="Add categories to organise your products." />}
        renderItem={({ item: cat }) => (
          <Card>
            {editingId === cat.id ? (
              <View className="flex-row items-center p-3 gap-2">
                <TextInput
                  value={editingName}
                  onChangeText={setEditingName}
                  className="flex-1 border border-[#E5E5E5] px-3 py-2 text-sm text-[#0A0A0A]"
                  autoFocus
                  onSubmitEditing={() => handleUpdate(cat)}
                />
                <TouchableOpacity onPress={() => handleUpdate(cat)} className="bg-[#0A0A0A] px-3 py-2">
                  <Ionicons name="checkmark" size={16} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setEditingId(null)} className="bg-[#F0F0F0] px-3 py-2">
                  <Ionicons name="close" size={16} color="#737373" />
                </TouchableOpacity>
              </View>
            ) : (
              <View className="flex-row items-center px-4 py-3">
                <Text className="flex-1 text-sm font-bold text-[#0A0A0A]">{cat.name}</Text>
                <TouchableOpacity
                  onPress={() => { setEditingId(cat.id); setEditingName(cat.name); }}
                  className="mr-3"
                >
                  <Ionicons name="create-outline" size={18} color="#737373" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(cat)}>
                  <Ionicons name="trash-outline" size={18} color="#ef4444" />
                </TouchableOpacity>
              </View>
            )}
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
