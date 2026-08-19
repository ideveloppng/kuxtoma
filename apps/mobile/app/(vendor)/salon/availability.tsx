import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getSalonAvailability, saveSalonAvailability } from '../../../lib/firestore';
import type { DayAvailability, SalonAvailability } from '@kuxtoma/core';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
type Day = typeof DAYS[number];

const DAY_LABELS: Record<Day, string> = {
  monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday',
  thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday',
};

function defaultAvailability(): Omit<SalonAvailability, 'storeId' | 'updatedAt'> {
  return {
    monday:    { open: true,  from: '09:00', to: '18:00' },
    tuesday:   { open: true,  from: '09:00', to: '18:00' },
    wednesday: { open: true,  from: '09:00', to: '18:00' },
    thursday:  { open: true,  from: '09:00', to: '18:00' },
    friday:    { open: true,  from: '09:00', to: '18:00' },
    saturday:  { open: false, from: '09:00', to: '17:00' },
    sunday:    { open: false, from: '10:00', to: '16:00' },
    slotIntervalMinutes: 30,
    bufferMinutes: 10,
    depositPercent: 0,
    maxAdvanceBookingDays: 30,
  };
}

const S = {
  input: {
    borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 10,
    backgroundColor: '#F9F9F9', paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: '#0D0D0D', textAlign: 'center' as const,
  },
  label: { fontSize: 12, fontWeight: '700' as const, color: '#8E8E93', marginBottom: 6, letterSpacing: 0.5 },
};

export default function SalonAvailabilityScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avail, setAvail] = useState<Omit<SalonAvailability, 'storeId' | 'updatedAt'>>(defaultAvailability());

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      const a = await getSalonAvailability(s.id);
      if (a) {
        const { storeId: _, updatedAt: __, ...rest } = a;
        setAvail(rest);
      }
      setLoading(false);
    });
  }, [user]));

  function updateDay(day: Day, patch: Partial<DayAvailability>) {
    setAvail((p) => ({ ...p, [day]: { ...p[day], ...patch } }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      await saveSalonAvailability(storeId, avail);
      Toast.show({ type: 'success', text1: 'Availability saved' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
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
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Salon</Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Availability</Text>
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

            {/* Working Hours */}
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', marginBottom: 20 }}>
              <View style={{ paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Working Hours</Text>
                <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 2 }}>Toggle days open/closed and set your hours.</Text>
              </View>
              {DAYS.map((day) => {
                const d = avail[day];
                return (
                  <View key={day} style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: d.open ? 12 : 0 }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: '#0D0D0D' }}>{DAY_LABELS[day]}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Text style={{ fontSize: 13, color: d.open ? '#059669' : '#8E8E93' }}>{d.open ? 'Open' : 'Closed'}</Text>
                        <Switch
                          value={d.open}
                          onValueChange={(v) => updateDay(day, { open: v })}
                          trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }}
                          thumbColor="#fff"
                        />
                      </View>
                    </View>
                    {d.open && (
                      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                        <View style={{ flex: 1 }}>
                          <Text style={S.label}>Opens</Text>
                          <TextInput
                            style={S.input}
                            value={d.from}
                            onChangeText={(v) => updateDay(day, { from: v })}
                            placeholder="09:00"
                            placeholderTextColor="#C7C7CC"
                          />
                        </View>
                        <Text style={{ color: '#8E8E93', marginTop: 18 }}>—</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={S.label}>Closes</Text>
                          <TextInput
                            style={S.input}
                            value={d.to}
                            onChangeText={(v) => updateDay(day, { to: v })}
                            placeholder="18:00"
                            placeholderTextColor="#C7C7CC"
                          />
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            {/* Booking Settings */}
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', marginBottom: 20 }}>
              <View style={{ paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Booking Settings</Text>
              </View>
              <View style={{ padding: 16, gap: 16 }}>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={S.label}>Slot Interval (min)</Text>
                    <TextInput
                      style={S.input}
                      value={String(avail.slotIntervalMinutes)}
                      onChangeText={(v) => setAvail((p) => ({ ...p, slotIntervalMinutes: Number(v) || 30 }))}
                      keyboardType="numeric"
                      placeholder="30"
                      placeholderTextColor="#C7C7CC"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={S.label}>Buffer (min)</Text>
                    <TextInput
                      style={S.input}
                      value={String(avail.bufferMinutes)}
                      onChangeText={(v) => setAvail((p) => ({ ...p, bufferMinutes: Number(v) || 0 }))}
                      keyboardType="numeric"
                      placeholder="10"
                      placeholderTextColor="#C7C7CC"
                    />
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={S.label}>Deposit %</Text>
                    <TextInput
                      style={S.input}
                      value={String(avail.depositPercent)}
                      onChangeText={(v) => setAvail((p) => ({ ...p, depositPercent: Math.min(100, Number(v) || 0) }))}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor="#C7C7CC"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={S.label}>Max Advance (days)</Text>
                    <TextInput
                      style={S.input}
                      value={String(avail.maxAdvanceBookingDays)}
                      onChangeText={(v) => setAvail((p) => ({ ...p, maxAdvanceBookingDays: Number(v) || 30 }))}
                      keyboardType="numeric"
                      placeholder="30"
                      placeholderTextColor="#C7C7CC"
                    />
                  </View>
                </View>
              </View>
            </View>

          </ScrollView>
        )}

        {!loading && (
          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
            <TouchableOpacity onPress={handleSave} disabled={saving} style={{ backgroundColor: '#6B6CF4', paddingVertical: 16, borderRadius: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Save Availability</Text>}
            </TouchableOpacity>
          </View>
        )}
      </View>
      </KeyboardAvoidingView>
    </View>
  );
}
