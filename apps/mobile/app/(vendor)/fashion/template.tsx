import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, Switch,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getMeasurementTemplate, saveMeasurementTemplate } from '../../../lib/firestore';
import type { MeasurementField, FabricOption } from '@kuxtoma/core';

function genId() { return Math.random().toString(36).slice(2, 9); }

const S = {
  input: {
    borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12,
    backgroundColor: '#F9F9F9', paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#0D0D0D',
  } as const,
  label: { fontSize: 12, fontWeight: '700' as const, color: '#8E8E93', marginBottom: 6, letterSpacing: 0.5 },
  section: { backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' as const, marginBottom: 20 },
  sectionHeader: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' },
};

export default function FashionTemplateScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<MeasurementField[]>([]);
  const [fabrics, setFabrics] = useState<FabricOption[]>([]);
  const [depositPercent, setDepositPercent] = useState(50);

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      const t = await getMeasurementTemplate(s.id);
      if (t) {
        setFields(t.fields);
        setFabrics(t.fabrics);
        setDepositPercent(t.depositPercent);
      } else {
        setFields([
          { id: genId(), label: 'Bust', unit: 'inches', hint: 'Measure at fullest part', required: true },
          { id: genId(), label: 'Waist', unit: 'inches', hint: 'Measure at narrowest part', required: true },
          { id: genId(), label: 'Hips', unit: 'inches', hint: 'Measure at fullest part below waist', required: true },
          { id: genId(), label: 'Height', unit: 'inches', required: true },
          { id: genId(), label: 'Shoulder Width', unit: 'inches', required: false },
          { id: genId(), label: 'Sleeve Length', unit: 'inches', required: false },
        ]);
      }
      setLoading(false);
    });
  }, [user]));

  function addField() {
    setFields((p) => [...p, { id: genId(), label: '', unit: 'inches', hint: '', required: true }]);
  }

  function removeField(id: string) {
    setFields((p) => p.filter((f) => f.id !== id));
  }

  function updateField(id: string, patch: Partial<MeasurementField>) {
    setFields((p) => p.map((f) => f.id === id ? { ...f, ...patch } : f));
  }

  function addFabric() {
    setFabrics((p) => [...p, { id: genId(), name: '', priceExtra: 0 }]);
  }

  function removeFabric(id: string) {
    setFabrics((p) => p.filter((f) => f.id !== id));
  }

  function updateFabric(id: string, patch: Partial<FabricOption>) {
    setFabrics((p) => p.map((f) => f.id === id ? { ...f, ...patch } : f));
  }

  async function handleSave() {
    if (fields.some((f) => !f.label.trim())) {
      Toast.show({ type: 'error', text1: 'All measurement fields need a label' });
      return;
    }
    if (fabrics.some((f) => !f.name.trim())) {
      Toast.show({ type: 'error', text1: 'All fabric options need a name' });
      return;
    }
    setSaving(true);
    try {
      await saveMeasurementTemplate(storeId, { fields, fabrics, depositPercent });
      Toast.show({ type: 'success', text1: 'Template saved' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity onPress={() => router.back()} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </TouchableOpacity>
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Fashion</Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Fabrics & Measurements</Text>
          </View>
        </View>
      </SafeAreaView>

      <View style={{ flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
        {loading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color="#6B6CF4" />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>

            {/* Measurement Fields */}
            <View style={S.section}>
              <View style={S.sectionHeader}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Measurement Fields</Text>
                <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 2 }}>Fields customers fill in when placing a custom order.</Text>
              </View>
              {fields.map((field, i) => (
                <View key={field.id} style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#8E8E93' }}>Field {i + 1}</Text>
                    <TouchableOpacity onPress={() => removeField(field.id)}>
                      <Text style={{ fontSize: 13, color: '#EF4444', fontWeight: '600' }}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ marginBottom: 10 }}>
                    <Text style={S.label}>Label *</Text>
                    <TextInput
                      style={S.input}
                      value={field.label}
                      onChangeText={(v) => updateField(field.id, { label: v })}
                      placeholder="e.g. Bust, Waist, Hip"
                      placeholderTextColor="#C7C7CC"
                    />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12, marginBottom: 10 }}>
                    <TouchableOpacity
                      onPress={() => updateField(field.id, { unit: 'inches' })}
                      style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: field.unit === 'inches' ? '#6B6CF4' : '#F2F2F7' }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: field.unit === 'inches' ? '#fff' : '#8E8E93' }}>Inches</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => updateField(field.id, { unit: 'cm' })}
                      style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: field.unit === 'cm' ? '#6B6CF4' : '#F2F2F7' }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: field.unit === 'cm' ? '#fff' : '#8E8E93' }}>cm</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ marginBottom: 10 }}>
                    <Text style={S.label}>Hint (optional)</Text>
                    <TextInput
                      style={S.input}
                      value={field.hint ?? ''}
                      onChangeText={(v) => updateField(field.id, { hint: v })}
                      placeholder="e.g. Measure at fullest part"
                      placeholderTextColor="#C7C7CC"
                    />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Switch
                      value={field.required}
                      onValueChange={(v) => updateField(field.id, { required: v })}
                      trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }}
                      thumbColor="#fff"
                    />
                    <Text style={{ fontSize: 14, color: '#0D0D0D' }}>Required</Text>
                  </View>
                </View>
              ))}
              <TouchableOpacity onPress={addField} style={{ paddingVertical: 14, alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#6B6CF4' }}>+ Add Measurement Field</Text>
              </TouchableOpacity>
            </View>

            {/* Fabric Options */}
            <View style={S.section}>
              <View style={S.sectionHeader}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Fabric Options</Text>
                <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 2 }}>Fabrics customers can choose from. Add a price surcharge if it costs extra.</Text>
              </View>
              {fabrics.map((fabric) => (
                <View key={fabric.id} style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
                    <View style={{ flex: 2 }}>
                      <Text style={S.label}>Fabric Name *</Text>
                      <TextInput
                        style={S.input}
                        value={fabric.name}
                        onChangeText={(v) => updateFabric(fabric.id, { name: v })}
                        placeholder="e.g. Ankara, Lace"
                        placeholderTextColor="#C7C7CC"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={S.label}>Extra (₦)</Text>
                      <TextInput
                        style={S.input}
                        value={String(fabric.priceExtra)}
                        onChangeText={(v) => updateFabric(fabric.id, { priceExtra: Number(v) || 0 })}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor="#C7C7CC"
                      />
                    </View>
                    <TouchableOpacity onPress={() => removeFabric(fabric.id)} style={{ paddingBottom: 12 }}>
                      <Ionicons name="trash-outline" size={18} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              <TouchableOpacity onPress={addFabric} style={{ paddingVertical: 14, alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#6B6CF4' }}>+ Add Fabric Option</Text>
              </TouchableOpacity>
            </View>

            {/* Deposit Policy */}
            <View style={S.section}>
              <View style={S.sectionHeader}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Deposit Policy</Text>
              </View>
              <View style={{ padding: 16 }}>
                <Text style={S.label}>Deposit % (0 = no deposit)</Text>
                <TextInput
                  style={S.input}
                  value={String(depositPercent)}
                  onChangeText={(v) => setDepositPercent(Math.min(100, Math.max(0, Number(v) || 0)))}
                  keyboardType="numeric"
                  placeholder="50"
                  placeholderTextColor="#C7C7CC"
                />
                <Text style={{ fontSize: 13, color: '#8E8E93', marginTop: 8 }}>
                  {depositPercent === 0
                    ? 'No deposit required — customers pay in full.'
                    : `Customers pay ${depositPercent}% upfront, ${100 - depositPercent}% before delivery.`}
                </Text>
              </View>
            </View>

          </ScrollView>
        )}

        {!loading && (
          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={{ backgroundColor: '#6B6CF4', paddingVertical: 16, borderRadius: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Save Template</Text>}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}
