import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../lib/firestore';
import type { Store, DeliveryZone } from '@kuxtoma/core';
import { Card, Button, Input, Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo',
  'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa',
  'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba',
  'Yobe', 'Zamfara',
];

function uuid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

export default function DeliveryScreen() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [defaultFee, setDefaultFee] = useState('');
  const [freeAbove, setFreeAbove] = useState('');
  const [expandedZone, setExpandedZone] = useState<string | null>(null);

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

  async function handleSave() {
    if (!store) return;
    setSaving(true);
    try {
      await updateStore(store.id, {
        deliveryZones: zones,
        defaultDeliveryFee: defaultFee ? parseFloat(defaultFee) : undefined,
        freeDeliveryAbove: freeAbove ? parseFloat(freeAbove) : undefined,
      });
      Toast.show({ type: 'success', text1: 'Delivery settings saved' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
        {/* Global defaults */}
        <Card className="p-4 gap-3">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Global Settings</Text>
          <Input
            label="Default Delivery Fee (₦)"
            value={defaultFee}
            onChangeText={setDefaultFee}
            keyboardType="decimal-pad"
            placeholder="Used when no zone matches"
          />
          <Input
            label="Free Delivery Above (₦)"
            value={freeAbove}
            onChangeText={setFreeAbove}
            keyboardType="decimal-pad"
            placeholder="e.g. 20000 — leave empty to disable"
          />
        </Card>

        {/* Zones */}
        <TouchableOpacity onPress={addZone} className="bg-[#0A0A0A] py-3.5 items-center">
          <Text className="text-[11px] font-bold uppercase tracking-widest text-white">+ Add Delivery Zone</Text>
        </TouchableOpacity>

        {zones.map(zone => (
          <Card key={zone.id} className="overflow-hidden">
            <TouchableOpacity
              onPress={() => setExpandedZone(expandedZone === zone.id ? null : zone.id)}
              className="flex-row items-center px-4 py-3"
            >
              <View className="flex-1">
                <Text className="text-sm font-bold text-[#0A0A0A]">{zone.name || 'Unnamed Zone'}</Text>
                <Text className="text-[11px] text-[#737373] mt-0.5">
                  {zone.states.length} state{zone.states.length !== 1 ? 's' : ''} · ₦{zone.fee.toLocaleString()}
                </Text>
              </View>
              <View className="flex-row gap-2 items-center">
                <TouchableOpacity onPress={() => removeZone(zone.id)}>
                  <Ionicons name="trash-outline" size={18} color="#ef4444" />
                </TouchableOpacity>
                <Ionicons name={expandedZone === zone.id ? 'chevron-up' : 'chevron-down'} size={16} color="#AAAAAA" />
              </View>
            </TouchableOpacity>

            {expandedZone === zone.id && (
              <View className="px-4 pb-4 border-t border-[#F0F0F0] gap-3 pt-3">
                <View>
                  <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Zone Name</Text>
                  <TextInput
                    value={zone.name}
                    onChangeText={v => updateZone(zone.id, 'name', v)}
                    placeholder="e.g. Lagos, South West"
                    className="border border-[#E5E5E5] px-3 py-2.5 text-sm text-[#0A0A0A]"
                  />
                </View>
                <View>
                  <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Delivery Fee (₦)</Text>
                  <TextInput
                    value={String(zone.fee)}
                    onChangeText={v => updateZone(zone.id, 'fee', parseFloat(v) || 0)}
                    keyboardType="decimal-pad"
                    className="border border-[#E5E5E5] px-3 py-2.5 text-sm text-[#0A0A0A]"
                  />
                </View>
                <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">States</Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {NIGERIAN_STATES.map(state => (
                    <TouchableOpacity
                      key={state}
                      onPress={() => toggleState(zone.id, state)}
                      className={`px-2.5 py-1 border ${zone.states.includes(state) ? 'bg-[#0A0A0A] border-[#0A0A0A]' : 'border-[#E5E5E5]'}`}
                    >
                      <Text className={`text-[9px] font-bold uppercase tracking-widest ${zone.states.includes(state) ? 'text-white' : 'text-[#737373]'}`}>
                        {state}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
          </Card>
        ))}

        <Button onPress={handleSave} loading={saving}>Save Delivery Settings</Button>
      </ScrollView>
    </SafeAreaView>
  );
}
