import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, Alert, Modal, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId,
  getFashionMeasurementTemplates,
  createFashionMeasurementTemplate,
  updateFashionMeasurementTemplate,
  deleteFashionMeasurementTemplate,
} from '../../../lib/firestore';
import type { FashionMeasurementTemplate, MeasurementField, FabricOption } from '@kuxtoma/core';

function genId() { return Math.random().toString(36).slice(2, 9); }

type Draft = { name: string; fields: MeasurementField[]; fabrics: FabricOption[]; depositPercent: number };

const EMPTY_DRAFT: Draft = {
  name: '',
  fields: [
    { id: genId(), label: 'Bust / Chest', unit: 'inches', hint: 'Measure around the fullest part', required: true },
    { id: genId(), label: 'Waist', unit: 'inches', hint: 'Measure at narrowest point', required: true },
    { id: genId(), label: 'Hips', unit: 'inches', hint: 'Measure around the fullest part below waist', required: true },
    { id: genId(), label: 'Height', unit: 'inches', required: true },
  ],
  fabrics: [],
  depositPercent: 50,
};

const S = {
  input: {
    borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12,
    backgroundColor: '#F9F9F9', paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#0D0D0D',
  } as const,
  label: { fontSize: 12, fontWeight: '700' as const, color: '#8E8E93', marginBottom: 6, letterSpacing: 0.5 },
  section: { backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' as const, marginBottom: 16 },
  sectionHeader: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' },
};

export default function FashionTemplateScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<FashionMeasurementTemplate[]>([]);
  const [editing, setEditing] = useState<FashionMeasurementTemplate | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState('');

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setTemplates(await getFashionMeasurementTemplates(s.id));
      setLoading(false);
    });
  }, [user]));

  function openNew() {
    setEditing(null);
    setDraft({ ...EMPTY_DRAFT, fields: EMPTY_DRAFT.fields.map((f) => ({ ...f, id: genId() })) });
    setShowForm(true);
  }

  function openEdit(t: FashionMeasurementTemplate) {
    setEditing(t);
    setDraft({ name: t.name, fields: t.fields, fabrics: t.fabrics, depositPercent: t.depositPercent });
    setShowForm(true);
  }

  function confirmDelete(t: FashionMeasurementTemplate) {
    Alert.alert('Delete Template', `Delete "${t.name}"? Styles using it won't be affected.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          setDeleting(t.id);
          try {
            await deleteFashionMeasurementTemplate(storeId, t.id);
            setTemplates((prev) => prev.filter((x) => x.id !== t.id));
            Toast.show({ type: 'success', text1: 'Template deleted' });
          } finally {
            setDeleting('');
          }
        },
      },
    ]);
  }

  function addField() {
    setDraft((p) => ({ ...p, fields: [...p.fields, { id: genId(), label: '', unit: 'inches', hint: '', required: true }] }));
  }

  function removeField(id: string) {
    setDraft((p) => ({ ...p, fields: p.fields.filter((f) => f.id !== id) }));
  }

  function updateField(id: string, patch: Partial<MeasurementField>) {
    setDraft((p) => ({ ...p, fields: p.fields.map((f) => f.id === id ? { ...f, ...patch } : f) }));
  }

  function addFabric() {
    setDraft((p) => ({ ...p, fabrics: [...p.fabrics, { id: genId(), name: '', priceExtra: 0 }] }));
  }

  function removeFabric(id: string) {
    setDraft((p) => ({ ...p, fabrics: p.fabrics.filter((f) => f.id !== id) }));
  }

  function updateFabric(id: string, patch: Partial<FabricOption>) {
    setDraft((p) => ({ ...p, fabrics: p.fabrics.map((f) => f.id === id ? { ...f, ...patch } : f) }));
  }

  async function handleSave() {
    if (!draft.name.trim()) { Toast.show({ type: 'error', text1: 'Template name is required' }); return; }
    if (draft.fields.some((f) => !f.label.trim())) { Toast.show({ type: 'error', text1: 'All fields need a label' }); return; }
    if (draft.fabrics.some((f) => !f.name.trim())) { Toast.show({ type: 'error', text1: 'All fabric options need a name' }); return; }
    setSaving(true);
    try {
      const data = { name: draft.name.trim(), fields: draft.fields, fabrics: draft.fabrics, depositPercent: draft.depositPercent };
      if (editing) {
        await updateFashionMeasurementTemplate(storeId, editing.id, data);
        setTemplates((prev) => prev.map((t) => t.id === editing.id ? { ...t, ...data } : t));
        Toast.show({ type: 'success', text1: 'Template updated' });
      } else {
        const id = await createFashionMeasurementTemplate(storeId, data);
        setTemplates((prev) => [...prev, { id, storeId, ...data } as FashionMeasurementTemplate]);
        Toast.show({ type: 'success', text1: 'Template created' });
      }
      setShowForm(false);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => router.back()} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
              <Ionicons name="arrow-back" size={18} color="#fff" />
            </TouchableOpacity>
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Fashion</Text>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Measurement Templates</Text>
            </View>
          </View>
          <TouchableOpacity onPress={openNew} style={{ backgroundColor: '#6B6CF4', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 }}>
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>+ New</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <View style={{ flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
        {loading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color="#6B6CF4" />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>

            {/* Info banner */}
            <View style={{ backgroundColor: '#EEF0FF', borderRadius: 14, padding: 14, flexDirection: 'row', gap: 10, marginBottom: 16 }}>
              <Ionicons name="information-circle-outline" size={18} color="#6B6CF4" style={{ marginTop: 1 }} />
              <Text style={{ flex: 1, color: '#6B6CF4', fontSize: 12, lineHeight: 18 }}>
                Create a template for each garment type (e.g. "Pant Trousers", "Gown", "Shirt"), then attach it to a style.
              </Text>
            </View>

            {templates.length === 0 ? (
              <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center' }}>
                <Ionicons name="document-text-outline" size={40} color="#C7C7CC" />
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#0D0D0D', marginTop: 14, marginBottom: 6 }}>No templates yet</Text>
                <Text style={{ fontSize: 13, color: '#8E8E93', textAlign: 'center', lineHeight: 20, marginBottom: 20 }}>
                  Each template defines what measurements and fabric choices are shown when a customer places an order for a specific style.
                </Text>
                <TouchableOpacity onPress={openNew} style={{ backgroundColor: '#6B6CF4', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Create First Template</Text>
                </TouchableOpacity>
              </View>
            ) : (
              templates.map((t) => (
                <View key={t.id} style={{ backgroundColor: '#fff', borderRadius: 16, marginBottom: 12, overflow: 'hidden' }}>
                  <View style={{ padding: 16 }}>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: '#0D0D0D', marginBottom: 4 }}>{t.name}</Text>
                    <Text style={{ fontSize: 12, color: '#8E8E93' }}>
                      {t.fields.length} measurement field{t.fields.length !== 1 ? 's' : ''}
                      {t.fabrics.length > 0 ? ` · ${t.fabrics.length} fabric option${t.fabrics.length !== 1 ? 's' : ''}` : ''}
                      {t.depositPercent > 0 ? ` · ${t.depositPercent}% deposit` : ''}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
                    <TouchableOpacity onPress={() => openEdit(t)} style={{ flex: 1, paddingVertical: 12, alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0D0D0D' }}>Edit</Text>
                    </TouchableOpacity>
                    <View style={{ width: 1, backgroundColor: '#F2F2F7' }} />
                    <TouchableOpacity onPress={() => confirmDelete(t)} disabled={deleting === t.id} style={{ flex: 1, paddingVertical: 12, alignItems: 'center', opacity: deleting === t.id ? 0.5 : 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#EF4444' }}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </View>

      {/* Add / Edit modal */}
      <Modal visible={showForm} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowForm(false)}>
        <View style={{ flex: 1, backgroundColor: '#F2F2F7' }}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={{ backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0D0D0D' }}>{editing ? 'Edit Template' : 'New Template'}</Text>
            <TouchableOpacity onPress={() => setShowForm(false)}>
              <Ionicons name="close" size={24} color="#8E8E93" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>

            {/* Name */}
            <View style={{ marginBottom: 16 }}>
              <Text style={S.label}>Template Name *</Text>
              <TextInput
                style={S.input}
                value={draft.name}
                onChangeText={(v) => setDraft((p) => ({ ...p, name: v }))}
                placeholder="e.g. Pant Trousers, Gown, Shirt"
                placeholderTextColor="#C7C7CC"
              />
            </View>

            {/* Measurement Fields */}
            <View style={S.section}>
              <View style={S.sectionHeader}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Measurement Fields</Text>
                <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 2 }}>Fields customers fill in when ordering a style with this template.</Text>
              </View>
              {draft.fields.map((field, i) => (
                <View key={field.id} style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#8E8E93' }}>Field {i + 1}</Text>
                    <TouchableOpacity onPress={() => removeField(field.id)}>
                      <Text style={{ fontSize: 13, color: '#EF4444', fontWeight: '600' }}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ marginBottom: 10 }}>
                    <Text style={S.label}>Label *</Text>
                    <TextInput style={S.input} value={field.label} onChangeText={(v) => updateField(field.id, { label: v })} placeholder="e.g. Bust, Waist, Hip" placeholderTextColor="#C7C7CC" />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12, marginBottom: 10 }}>
                    <TouchableOpacity onPress={() => updateField(field.id, { unit: 'inches' })} style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: field.unit === 'inches' ? '#6B6CF4' : '#F2F2F7' }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: field.unit === 'inches' ? '#fff' : '#8E8E93' }}>Inches</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => updateField(field.id, { unit: 'cm' })} style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: field.unit === 'cm' ? '#6B6CF4' : '#F2F2F7' }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: field.unit === 'cm' ? '#fff' : '#8E8E93' }}>cm</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ marginBottom: 10 }}>
                    <Text style={S.label}>Hint (optional)</Text>
                    <TextInput style={S.input} value={field.hint ?? ''} onChangeText={(v) => updateField(field.id, { hint: v })} placeholder="e.g. Measure at fullest part" placeholderTextColor="#C7C7CC" />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Switch value={field.required} onValueChange={(v) => updateField(field.id, { required: v })} trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }} thumbColor="#fff" />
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
                <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 2 }}>Leave empty if not applicable for this style type.</Text>
              </View>
              {draft.fabrics.map((fabric) => (
                <View key={fabric.id} style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
                    <View style={{ flex: 2 }}>
                      <Text style={S.label}>Fabric Name *</Text>
                      <TextInput style={S.input} value={fabric.name} onChangeText={(v) => updateFabric(fabric.id, { name: v })} placeholder="e.g. Ankara, Lace" placeholderTextColor="#C7C7CC" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={S.label}>Extra (₦)</Text>
                      <TextInput style={S.input} value={String(fabric.priceExtra)} onChangeText={(v) => updateFabric(fabric.id, { priceExtra: Number(v) || 0 })} keyboardType="numeric" placeholder="0" placeholderTextColor="#C7C7CC" />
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
                  value={String(draft.depositPercent)}
                  onChangeText={(v) => setDraft((p) => ({ ...p, depositPercent: Math.min(100, Math.max(0, Number(v) || 0)) }))}
                  keyboardType="numeric"
                  placeholder="50"
                  placeholderTextColor="#C7C7CC"
                />
                <Text style={{ fontSize: 13, color: '#8E8E93', marginTop: 8 }}>
                  {draft.depositPercent === 0
                    ? 'No deposit — customers pay in full.'
                    : `Customers pay ${draft.depositPercent}% upfront, ${100 - draft.depositPercent}% before delivery.`}
                </Text>
              </View>
            </View>

          </ScrollView>

          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
            <TouchableOpacity onPress={handleSave} disabled={saving} style={{ backgroundColor: '#6B6CF4', paddingVertical: 16, borderRadius: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{editing ? 'Save Changes' : 'Create Template'}</Text>}
            </TouchableOpacity>
          </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}
