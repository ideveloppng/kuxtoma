import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../lib/firestore';
import type { Store, DeliveryZone } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

const NIGERIAN_STATES = [
  'Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno',
  'Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo',
  'Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa',
  'Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara',
];

function uuid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

export default function DeliveryScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [defaultFee, setDefaultFee] = useState('');
  const [freeAbove, setFreeAbove] = useState('');
  const [expandedZone, setExpandedZone] = useState<string | null>(null);
  const [areaInputs, setAreaInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStore(s);
      setZones(s.deliveryZones ?? []);
      setDefaultFee(s.defaultDeliveryFee != null ? String(s.defaultDeliveryFee) : '');
      setFreeAbove(s.freeDeliveryAbove != null ? String(s.freeDeliveryAbove) : '');
      setLoading(false);
    }
    init();
  }, [user]);

  function addZone() {
    const z: DeliveryZone = { id: uuid(), name: 'New Zone', states: [], fee: 0 };
    setZones(prev => [...prev, z]);
    setExpandedZone(z.id);
  }

  function removeZone(id: string) {
    Alert.alert('Remove Zone', 'Remove this delivery zone?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => setZones(prev => prev.filter(z => z.id !== id)) },
    ]);
  }

  function updateZone(id: string, field: keyof DeliveryZone, value: any) {
    setZones(prev => prev.map(z => z.id === id ? { ...z, [field]: value } : z));
  }

  function toggleState(zoneId: string, state: string) {
    setZones(prev => prev.map(z => {
      if (z.id !== zoneId) return z;
      const states = z.states.includes(state) ? z.states.filter(s => s !== state) : [...z.states, state];
      return { ...z, states };
    }));
  }

  function addArea(zoneId: string) {
    const tag = (areaInputs[zoneId] ?? '').trim();
    if (!tag) return;
    setZones(prev => prev.map(z => {
      if (z.id !== zoneId) return z;
      const areas = z.areas ?? [];
      if (areas.includes(tag)) return z;
      return { ...z, areas: [...areas, tag] };
    }));
    setAreaInputs(prev => ({ ...prev, [zoneId]: '' }));
  }

  function removeArea(zoneId: string, area: string) {
    setZones(prev => prev.map(z => {
      if (z.id !== zoneId) return z;
      return { ...z, areas: (z.areas ?? []).filter(a => a !== area) };
    }));
  }

  async function handleSave() {
    if (!store) return;
    const invalid = zones.find(z => z.states.length === 0);
    if (invalid) {
      Toast.show({ type: 'error', text1: `Zone "${invalid.name}" has no state selected`, text2: 'Select at least one state for each zone.' });
      setExpandedZone(invalid.id);
      return;
    }
    setSaving(true);
    try {
      await updateStore(store.id, {
        deliveryZones: zones,
        defaultDeliveryFee: defaultFee ? parseFloat(defaultFee) : undefined,
        freeDeliveryAbove: freeAbove ? parseFloat(freeAbove) : undefined,
      });
      Toast.show({ type: 'success', text1: 'Delivery settings saved!' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">

        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity
                  onPress={() => router.back()}
                  style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
                >
                  <Ionicons name="arrow-back" size={18} color="#fff" />
                </TouchableOpacity>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Delivery Zones</Text>
              </View>
              <TouchableOpacity
                onPress={addZone}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#6B6CF4', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 }}
              >
                <Ionicons name="add" size={16} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>Add Zone</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 20,
        }}>

          {/* Info */}
          <View style={{ backgroundColor: '#EEF0FF', borderRadius: 14, padding: 14, flexDirection: 'row', gap: 10 }}>
            <Ionicons name="information-circle-outline" size={18} color="#6B6CF4" style={{ marginTop: 1 }} />
            <Text style={{ flex: 1, color: '#6B6CF4', fontSize: 12, lineHeight: 18 }}>
              Add specific Areas/LGAs to a zone to set a different fee for areas within a state.
              Area zones take priority at checkout over state zones.
            </Text>
          </View>

          {/* Global defaults */}
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
              Global Defaults
            </Text>
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
              {[
                { label: 'Default Delivery Fee (₦)', value: defaultFee, set: setDefaultFee, placeholder: 'Used when no zone matches' },
                { label: 'Free Delivery Above (₦)',  value: freeAbove, set: setFreeAbove,  placeholder: 'e.g. 20000 — leave empty to disable' },
              ].map(f => (
                <View key={f.label}>
                  <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>{f.label}</Text>
                  <TextInput
                    value={f.value}
                    onChangeText={f.set}
                    placeholder={f.placeholder}
                    placeholderTextColor="#C7C7CC"
                    keyboardType="decimal-pad"
                    style={{ backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: '#0D0D0D' }}
                  />
                </View>
              ))}
            </View>
          </View>

          {/* Zones */}
          {zones.length > 0 && (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Zones ({zones.length})
              </Text>
              <View style={{ gap: 10 }}>
                {zones.map(zone => {
                  const hasAreas = (zone.areas ?? []).length > 0;
                  return (
                    <View key={zone.id} style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                      {/* Zone header row */}
                      <TouchableOpacity
                        onPress={() => setExpandedZone(expandedZone === zone.id ? null : zone.id)}
                        style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 }}
                      >
                        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: hasAreas ? '#F5F3FF' : '#F0FFF4', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                          <Ionicons name={hasAreas ? 'location-outline' : 'car-outline'} size={16} color={hasAreas ? '#7C3AED' : '#10B981'} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>{zone.name || 'Unnamed Zone'}</Text>
                            {hasAreas && (
                              <View style={{ backgroundColor: '#EDE9FE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                                <Text style={{ fontSize: 9, fontWeight: '700', color: '#7C3AED' }}>AREA</Text>
                              </View>
                            )}
                          </View>
                          <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 1 }}>
                            {zone.states.length} state{zone.states.length !== 1 ? 's' : ''}
                            {hasAreas ? ` · ${zone.areas!.length} area${zone.areas!.length !== 1 ? 's' : ''}` : ''}
                            {' · '}₦{zone.fee.toLocaleString()}
                          </Text>
                        </View>
                        <TouchableOpacity onPress={() => removeZone(zone.id)} style={{ padding: 6, marginRight: 4 }}>
                          <Ionicons name="trash-outline" size={16} color="#EF4444" />
                        </TouchableOpacity>
                        <Ionicons name={expandedZone === zone.id ? 'chevron-up' : 'chevron-down'} size={14} color="#C7C7CC" />
                      </TouchableOpacity>

                      {/* Expanded */}
                      {expandedZone === zone.id && (
                        <View style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', padding: 16, gap: 14 }}>
                          <View>
                            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>Zone Name</Text>
                            <TextInput
                              value={zone.name}
                              onChangeText={v => updateZone(zone.id, 'name', v)}
                              placeholder="e.g. Lagos, South West, Wuse Abuja"
                              placeholderTextColor="#C7C7CC"
                              style={{ backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: '#0D0D0D' }}
                            />
                          </View>
                          <View>
                            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>Delivery Fee (₦)</Text>
                            <TextInput
                              value={String(zone.fee)}
                              onChangeText={v => updateZone(zone.id, 'fee', parseFloat(v) || 0)}
                              keyboardType="decimal-pad"
                              placeholderTextColor="#C7C7CC"
                              style={{ backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: '#0D0D0D' }}
                            />
                          </View>

                          {/* States */}
                          <View>
                            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 10 }}>States</Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                              {NIGERIAN_STATES.map(state => {
                                const selected = zone.states.includes(state);
                                return (
                                  <TouchableOpacity
                                    key={state}
                                    onPress={() => toggleState(zone.id, state)}
                                    style={{
                                      paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
                                      backgroundColor: selected ? '#6B6CF4' : '#F2F2F7',
                                    }}
                                  >
                                    <Text style={{ fontSize: 11, fontWeight: '600', color: selected ? '#fff' : '#737373' }}>
                                      {state}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          </View>

                          {/* Areas / LGAs */}
                          <View>
                            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 4 }}>
                              Specific Areas / LGAs <Text style={{ fontWeight: '400' }}>(optional)</Text>
                            </Text>
                            <View style={{ backgroundColor: '#FEF3C7', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                              <Text style={{ color: '#92400E', fontSize: 11, lineHeight: 17 }}>
                                <Text style={{ fontWeight: '700' }}>Important:</Text> You must also select the state(s) above that contain these areas.
                                {'\n'}Example: to cover Wuse in FCT → select <Text style={{ fontWeight: '700' }}>FCT</Text> above, then add "Wuse" here.
                              </Text>
                            </View>

                            {/* Existing area tags */}
                            {(zone.areas ?? []).length > 0 && (
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                                {zone.areas!.map(area => (
                                  <View key={area} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#EDE9FE', borderRadius: 6, paddingLeft: 8, paddingRight: 4, paddingVertical: 4 }}>
                                    <Text style={{ color: '#7C3AED', fontSize: 11, fontWeight: '600' }}>{area}</Text>
                                    <TouchableOpacity onPress={() => removeArea(zone.id, area)} style={{ paddingHorizontal: 4 }}>
                                      <Text style={{ color: '#7C3AED', fontSize: 14, fontWeight: '700' }}>×</Text>
                                    </TouchableOpacity>
                                  </View>
                                ))}
                              </View>
                            )}

                            {/* Add area input */}
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                              <TextInput
                                value={areaInputs[zone.id] ?? ''}
                                onChangeText={v => setAreaInputs(prev => ({ ...prev, [zone.id]: v }))}
                                onSubmitEditing={() => addArea(zone.id)}
                                placeholder="e.g. Wuse, Maitama, Gwarinpa"
                                placeholderTextColor="#C7C7CC"
                                returnKeyType="done"
                                style={{ flex: 1, backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 13, color: '#0D0D0D' }}
                              />
                              <TouchableOpacity
                                onPress={() => addArea(zone.id)}
                                style={{ backgroundColor: '#7C3AED', borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' }}
                              >
                                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>Add</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {zones.length === 0 && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 32, alignItems: 'center' }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#F0FFF4', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                <Ionicons name="car-outline" size={22} color="#10B981" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700', marginBottom: 4 }}>No zones yet</Text>
              <Text style={{ color: '#8E8E93', fontSize: 12, textAlign: 'center' }}>Tap "Add Zone" to define delivery areas and fees.</Text>
            </View>
          )}

          {/* Save */}
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={{ backgroundColor: '#6B6CF4', borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
          >
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{saving ? 'Saving…' : 'Save Delivery Settings'}</Text>
          </TouchableOpacity>

        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
