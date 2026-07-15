import { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, TextInput, Switch, Alert, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  getStoreByVendorId, getDiscountCodes, createDiscountCode,
  updateDiscountCode, deleteDiscountCode,
} from '../../lib/firestore';
import type { DiscountCode } from '@kuxtoma/core';
import { Badge, Card, Spinner, EmptyState, Button } from '../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

const INITIAL_FORM = {
  code: '', type: 'percentage' as 'percentage' | 'fixed',
  value: '', minOrderAmount: '', maxUses: '', isActive: true,
};

export default function DiscountsScreen() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setCodes(await getDiscountCodes(s.id));
      setLoading(false);
    }
    init();
  }, [user]);

  function setField(key: keyof typeof INITIAL_FORM, value: any) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  async function handleCreate() {
    if (!form.code.trim() || !form.value.trim() || !storeId) {
      Toast.show({ type: 'error', text1: 'Code and value are required' });
      return;
    }
    setSaving(true);
    try {
      const id = await createDiscountCode(storeId, {
        code: form.code.trim().toUpperCase(),
        type: form.type,
        value: parseFloat(form.value),
        minOrderAmount: form.minOrderAmount ? parseFloat(form.minOrderAmount) : undefined,
        maxUses: form.maxUses ? parseInt(form.maxUses, 10) : undefined,
        isActive: form.isActive,
      } as any);
      const newCode: DiscountCode = {
        id,
        storeId,
        code: form.code.trim().toUpperCase(),
        type: form.type,
        value: parseFloat(form.value),
        minOrderAmount: form.minOrderAmount ? parseFloat(form.minOrderAmount) : undefined,
        maxUses: form.maxUses ? parseInt(form.maxUses, 10) : undefined,
        isActive: form.isActive,
        usedCount: 0,
        createdAt: null as any,
      };
      setCodes(prev => [newCode, ...prev]);
      setForm(INITIAL_FORM);
      setCreating(false);
      Toast.show({ type: 'success', text1: 'Discount code created' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to create discount code' });
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(code: DiscountCode) {
    const next = !code.isActive;
    await updateDiscountCode(storeId, code.id, { isActive: next });
    setCodes(prev => prev.map(c => c.id === code.id ? { ...c, isActive: next } : c));
  }

  async function handleDelete(code: DiscountCode) {
    Alert.alert('Delete Code', `Delete "${code.code}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          await deleteDiscountCode(storeId, code.id);
          setCodes(prev => prev.filter(c => c.id !== code.id));
          Toast.show({ type: 'success', text1: 'Code deleted' });
        },
      },
    ]);
  }

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <FlatList
        data={codes}
        keyExtractor={c => c.id}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
        ListHeaderComponent={
          <View className="mb-2">
            {!creating ? (
              <TouchableOpacity
                onPress={() => setCreating(true)}
                className="bg-[#0A0A0A] py-3.5 items-center mb-2"
              >
                <Text className="text-[11px] font-bold uppercase tracking-widest text-white">+ New Discount Code</Text>
              </TouchableOpacity>
            ) : (
              <Card className="p-4 mb-2">
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">New Code</Text>
                <View className="gap-3">
                  <TextInput
                    value={form.code}
                    onChangeText={v => setField('code', v.toUpperCase())}
                    placeholder="CODE (e.g. SAVE10)"
                    autoCapitalize="characters"
                    className="border border-[#E5E5E5] px-3 py-2.5 text-sm font-mono text-[#0A0A0A]"
                  />
                  <View className="flex-row gap-2">
                    {(['percentage', 'fixed'] as const).map(t => (
                      <TouchableOpacity
                        key={t}
                        onPress={() => setField('type', t)}
                        className={`flex-1 py-2.5 items-center border ${form.type === t ? 'bg-[#0A0A0A] border-[#0A0A0A]' : 'border-[#E5E5E5]'}`}
                      >
                        <Text className={`text-[10px] font-bold uppercase tracking-widest ${form.type === t ? 'text-white' : 'text-[#737373]'}`}>
                          {t === 'percentage' ? 'Percentage %' : 'Fixed ₦'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    value={form.value}
                    onChangeText={v => setField('value', v)}
                    placeholder={form.type === 'percentage' ? 'Value (e.g. 10)' : 'Value in ₦'}
                    keyboardType="decimal-pad"
                    className="border border-[#E5E5E5] px-3 py-2.5 text-sm text-[#0A0A0A]"
                  />
                  <TextInput
                    value={form.minOrderAmount}
                    onChangeText={v => setField('minOrderAmount', v)}
                    placeholder="Min. order amount (optional)"
                    keyboardType="decimal-pad"
                    className="border border-[#E5E5E5] px-3 py-2.5 text-sm text-[#0A0A0A]"
                  />
                  <TextInput
                    value={form.maxUses}
                    onChangeText={v => setField('maxUses', v)}
                    placeholder="Max uses (optional)"
                    keyboardType="number-pad"
                    className="border border-[#E5E5E5] px-3 py-2.5 text-sm text-[#0A0A0A]"
                  />
                  <View className="flex-row items-center justify-between">
                    <Text className="text-sm font-bold text-[#0A0A0A]">Active</Text>
                    <Switch
                      value={form.isActive}
                      onValueChange={v => setField('isActive', v)}
                      trackColor={{ false: '#E5E5E5', true: '#0A0A0A' }}
                      thumbColor="#fff"
                    />
                  </View>
                  <View className="flex-row gap-2">
                    <Button onPress={handleCreate} loading={saving} className="flex-1">Create</Button>
                    <TouchableOpacity
                      onPress={() => { setCreating(false); setForm(INITIAL_FORM); }}
                      className="flex-1 border border-[#E5E5E5] py-3.5 items-center"
                    >
                      <Text className="text-[11px] font-bold uppercase tracking-widest text-[#737373]">Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            )}
          </View>
        }
        ListEmptyComponent={<EmptyState title="No discount codes" description="Create codes to offer discounts to customers." />}
        renderItem={({ item: code }) => (
          <Card>
            <View className="flex-row items-center px-4 py-3">
              <View className="flex-1">
                <Text className="text-base font-mono font-bold text-[#0A0A0A]">{code.code}</Text>
                <Text className="text-[11px] text-[#737373] mt-0.5">
                  {code.type === 'percentage' ? `${code.value}% off` : `₦${code.value.toLocaleString()} off`}
                  {code.minOrderAmount ? ` · min ₦${code.minOrderAmount.toLocaleString()}` : ''}
                  {code.maxUses ? ` · ${code.usedCount}/${code.maxUses} used` : ` · ${code.usedCount} used`}
                </Text>
              </View>
              <View className="flex-row items-center gap-3">
                <TouchableOpacity onPress={() => toggleActive(code)}>
                  <Badge variant={code.isActive ? 'success' : 'neutral'}>
                    {code.isActive ? 'Active' : 'Off'}
                  </Badge>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(code)}>
                  <Ionicons name="trash-outline" size={18} color="#ef4444" />
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
