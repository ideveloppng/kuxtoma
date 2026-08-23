import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Switch, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getDiscountCodes, createDiscountCode, updateDiscountCode, deleteDiscountCode } from '../../lib/firestore';
import type { DiscountCode } from '@kuxtoma/core';
import { Spinner } from '../../components/ui';
import Toast from 'react-native-toast-message';

const INITIAL = { code: '', type: 'percentage' as 'percentage' | 'fixed', value: '', minOrderAmount: '', maxUses: '', isActive: true };

const INP = {
  borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12,
  paddingHorizontal: 14, paddingVertical: 13,
  fontSize: 14, color: '#0D0D0D', backgroundColor: '#fff',
} as const;

export default function DiscountsScreen() {
  const { user } = useAuth();
  const router   = useRouter();
  const [storeId, setStoreId] = useState('');
  const [codes, setCodes]     = useState<DiscountCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [form, setForm]       = useState(INITIAL);
  const [togglingId, setTogglingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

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

  function setF<K extends keyof typeof INITIAL>(k: K, v: typeof INITIAL[K]) {
    setForm(p => ({ ...p, [k]: v }));
  }

  async function handleCreate() {
    if (!form.code.trim() || !form.value.trim()) {
      Toast.show({ type: 'error', text1: 'Code and value are required' }); return;
    }
    setSaving(true);
    try {
      const id = await createDiscountCode(storeId, {
        code: form.code.trim().toUpperCase(), type: form.type,
        value: parseFloat(form.value),
        minOrderAmount: form.minOrderAmount ? parseFloat(form.minOrderAmount) : undefined,
        maxUses: form.maxUses ? parseInt(form.maxUses, 10) : undefined,
        isActive: form.isActive,
      } as any);
      setCodes(p => [{
        id, storeId, code: form.code.trim().toUpperCase(), type: form.type,
        value: parseFloat(form.value),
        minOrderAmount: form.minOrderAmount ? parseFloat(form.minOrderAmount) : undefined,
        maxUses: form.maxUses ? parseInt(form.maxUses, 10) : undefined,
        isActive: form.isActive, usedCount: 0, createdAt: null as any,
      }, ...p]);
      setForm(INITIAL); setCreating(false);
      Toast.show({ type: 'success', text1: 'Discount code created' });
    } catch { Toast.show({ type: 'error', text1: 'Failed to create code' }); }
    finally { setSaving(false); }
  }

  async function toggleActive(code: DiscountCode) {
    if (togglingId) return;
    setTogglingId(code.id);
    try {
      const next = !code.isActive;
      await updateDiscountCode(storeId, code.id, { isActive: next });
      setCodes(p => p.map(c => c.id === code.id ? { ...c, isActive: next } : c));
    } finally {
      setTogglingId('');
    }
  }

  async function handleDelete(code: DiscountCode) {
    Alert.alert('Delete Code', `Delete "${code.code}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          setDeletingId(code.id);
          try {
            await deleteDiscountCode(storeId, code.id);
            setCodes(p => p.filter(c => c.id !== code.id));
            Toast.show({ type: 'success', text1: 'Code deleted' });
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
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Discounts</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>Promo codes for your customers</Text>
              </View>
              {!creating && (
                <TouchableOpacity
                  onPress={() => setCreating(true)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#6B6CF4' }}
                >
                  <Ionicons name="add" size={16} color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>New Code</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </SafeAreaView>

        {/* Light body */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 24, paddingHorizontal: 16, paddingBottom: 48, gap: 14,
        }}>

          {/* Create form */}
          {creating && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
              <Text style={{ color: '#8E8E93', fontSize: 10, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>
                New Discount Code
              </Text>

              <TextInput
                style={[INP, { fontFamily: 'monospace', letterSpacing: 1, textTransform: 'uppercase' }]}
                placeholder="e.g. SAVE10"
                placeholderTextColor="#C7C7CC"
                value={form.code}
                onChangeText={v => setF('code', v.toUpperCase())}
                autoCapitalize="characters"
              />

              {/* Type toggle */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {(['percentage', 'fixed'] as const).map(t => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setF('type', t)}
                    style={{
                      flex: 1, paddingVertical: 13, alignItems: 'center', borderRadius: 12,
                      backgroundColor: form.type === t ? '#0D0D0D' : '#F2F2F7',
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: form.type === t ? '#fff' : '#737373' }}>
                      {t === 'percentage' ? 'Percentage %' : 'Fixed ₦'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={INP}
                placeholder={form.type === 'percentage' ? 'Discount % (e.g. 10)' : 'Amount in ₦'}
                placeholderTextColor="#C7C7CC"
                value={form.value}
                onChangeText={v => setF('value', v)}
                keyboardType="decimal-pad"
              />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TextInput
                  style={[INP, { flex: 1 }]}
                  placeholder="Min order ₦ (opt.)"
                  placeholderTextColor="#C7C7CC"
                  value={form.minOrderAmount}
                  onChangeText={v => setF('minOrderAmount', v)}
                  keyboardType="decimal-pad"
                />
                <TextInput
                  style={[INP, { flex: 1 }]}
                  placeholder="Max uses (opt.)"
                  placeholderTextColor="#C7C7CC"
                  value={form.maxUses}
                  onChangeText={v => setF('maxUses', v)}
                  keyboardType="number-pad"
                />
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '600' }}>Active immediately</Text>
                <Switch
                  value={form.isActive}
                  onValueChange={v => setF('isActive', v)}
                  trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }}
                  thumbColor="#fff"
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  onPress={handleCreate}
                  disabled={saving}
                  style={{ flex: 1, backgroundColor: '#6B6CF4', borderRadius: 14, paddingVertical: 14, alignItems: 'center' }}
                >
                  {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>Create Code</Text>}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { setCreating(false); setForm(INITIAL); }}
                  style={{ flex: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: '#E5E5EA' }}
                >
                  <Text style={{ color: '#737373', fontSize: 14, fontWeight: '600' }}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* List */}
          {codes.length === 0 && !creating ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center' }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                <Ionicons name="pricetag-outline" size={22} color="#8E8E93" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>No discount codes</Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center' }}>
                Create promo codes to offer discounts to your customers.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {codes.map(code => (
                <View key={code.id} style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <Text style={{ fontSize: 16, fontWeight: '800', color: '#0D0D0D', letterSpacing: 1 }}>
                          {code.code}
                        </Text>
                        <View style={{
                          paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
                          backgroundColor: code.type === 'percentage' ? '#EEF0FF' : '#ECFDF5',
                        }}>
                          <Text style={{
                            fontSize: 10, fontWeight: '700',
                            color: code.type === 'percentage' ? '#6B6CF4' : '#10B981',
                          }}>
                            {code.type === 'percentage' ? `${code.value}% OFF` : `₦${code.value.toLocaleString()} OFF`}
                          </Text>
                        </View>
                      </View>
                      <Text style={{ color: '#8E8E93', fontSize: 12 }}>
                        {code.minOrderAmount ? `Min order ₦${code.minOrderAmount.toLocaleString()} · ` : ''}
                        {code.maxUses ? `${code.usedCount}/${code.maxUses} used` : `${code.usedCount} used`}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => handleDelete(code)} disabled={deletingId === code.id} style={{ padding: 4, opacity: deletingId === code.id ? 0.4 : 1 }}>
                      <Ionicons name="trash-outline" size={17} color="#EF4444" />
                    </TouchableOpacity>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#F2F2F7', paddingTop: 10 }}>
                    <Text style={{ fontSize: 13, color: code.isActive ? '#10B981' : '#8E8E93', fontWeight: '600' }}>
                      {code.isActive ? 'Active' : 'Inactive'}
                    </Text>
                    <Switch
                      value={code.isActive}
                      onValueChange={() => toggleActive(code)}
                      disabled={togglingId === code.id}
                      trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }}
                      thumbColor="#fff"
                    />
                  </View>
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
