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
import { getStoreByVendorId, updateStore } from '../../../lib/firestore';
import type { RestaurantSettings, DayKey } from '@kuxtoma/core';
import { DAY_KEYS, DAY_LABELS, resolveRestaurantSettings, getOpenStatus } from '@kuxtoma/core';

const S = {
  input: {
    borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 10,
    backgroundColor: '#F9F9F9', paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: '#0D0D0D', textAlign: 'center' as const,
  },
  label: { fontSize: 12, fontWeight: '700' as const, color: '#8E8E93', marginBottom: 6, letterSpacing: 0.5 },
  card: { backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' as const, marginBottom: 20 },
  cardHead: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' },
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function SwitchRow({ label, hint, value, onChange, last }: {
  label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean;
}) {
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', padding: 16,
      borderBottomWidth: last ? 0 : 1, borderBottomColor: '#F2F2F7',
    }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: '#0D0D0D' }}>{label}</Text>
        {hint ? <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 2 }}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }} thumbColor="#fff" />
    </View>
  );
}

function NumField({ label, value, onChange, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={S.label}>{label}</Text>
      <TextInput
        style={S.input} value={value} onChangeText={onChange}
        keyboardType="numeric" placeholder={placeholder} placeholderTextColor="#C7C7CC"
      />
    </View>
  );
}

export default function RestaurantSettingsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [isRestaurant, setIsRestaurant] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<RestaurantSettings>(resolveRestaurantSettings());
  const [minOrder, setMinOrder] = useState('');

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then((s) => {
      if (s) {
        setStoreId(s.id);
        setIsRestaurant(s.storeType === 'restaurant');
        const r = resolveRestaurantSettings(s.restaurant);
        setSettings(r);
        setMinOrder(r.minOrderAmount ? String(r.minOrderAmount) : '');
      }
      setLoading(false);
    });
  }, [user]));

  const patch = (p: Partial<RestaurantSettings>) => setSettings((prev) => ({ ...prev, ...p }));
  const patchDay = (k: DayKey, p: Partial<RestaurantSettings['hours'][DayKey]>) =>
    setSettings((prev) => ({ ...prev, hours: { ...prev.hours, [k]: { ...prev.hours[k], ...p } } }));
  const patchSched = (p: Partial<RestaurantSettings['scheduling']>) =>
    setSettings((prev) => ({ ...prev, scheduling: { ...prev.scheduling, ...p } }));

  function copyMondayToAll() {
    setSettings((prev) => {
      const hours = { ...prev.hours };
      DAY_KEYS.forEach((k) => { hours[k] = { ...prev.hours.mon }; });
      return { ...prev, hours };
    });
  }

  async function handleSave() {
    if (saving || !storeId) return;
    if (!settings.deliveryEnabled && !settings.pickupEnabled) {
      Toast.show({ type: 'error', text1: 'Enable delivery or pickup' }); return;
    }
    if (!DAY_KEYS.some((k) => settings.hours[k].isOpen)) {
      Toast.show({ type: 'error', text1: 'Open at least one day' }); return;
    }
    const bad = DAY_KEYS.find((k) => {
      const h = settings.hours[k];
      return h.isOpen && (!TIME_RE.test(h.open) || !TIME_RE.test(h.close));
    });
    if (bad) {
      Toast.show({ type: 'error', text1: `Use 24h HH:MM times for ${DAY_LABELS[bad]}`, text2: 'e.g. 09:00 or 21:30' });
      return;
    }
    setSaving(true);
    try {
      const min = minOrder.trim() ? Math.max(0, parseFloat(minOrder) || 0) : 0;
      // Firestore rejects nested `undefined`; drop the key when unset (the map is replaced on write).
      const { minOrderAmount: _omit, ...rest } = settings;
      void _omit;
      const next: RestaurantSettings = {
        ...rest,
        ...(min > 0 ? { minOrderAmount: min } : {}),
        scheduling: {
          ...settings.scheduling,
          maxDaysAhead: Math.min(30, Math.max(1, settings.scheduling.maxDaysAhead || 1)),
          slotIntervalMins: Math.max(5, settings.scheduling.slotIntervalMins || 30),
        },
      };
      await updateStore(storeId, { restaurant: next });
      setSettings(next);
      Toast.show({ type: 'success', text1: 'Restaurant settings saved' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  const status = getOpenStatus(settings);
  const dot = status.state === 'open' ? '#10B981' : status.state === 'paused' ? '#F59E0B' : '#EF4444';

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => router.back()} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
              <Ionicons name="arrow-back" size={18} color="#fff" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Restaurant</Text>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Hours & Ordering</Text>
            </View>
          </View>
        </SafeAreaView>

        <View style={{ flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
          {loading ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator size="large" color="#6B6CF4" />
            </View>
          ) : !isRestaurant ? (
            <View style={{ padding: 24 }}>
              <Text style={{ color: '#0D0D0D', fontSize: 14 }}>This screen is only for Restaurant stores. Change your business type in Profile settings.</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16, marginLeft: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} />
                <Text style={{ color: '#3C3C43', fontSize: 13 }}>Right now: {status.label}</Text>
              </View>

              <View style={S.card}>
                <SwitchRow
                  label="Accept orders"
                  hint="Turn off to pause everything immediately. Customers can't order or schedule while paused."
                  value={settings.acceptingOrders} onChange={(v) => patch({ acceptingOrders: v })} last
                />
              </View>

              <View style={S.card}>
                <View style={S.cardHead}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Opening Hours</Text>
                  <Text style={{ fontSize: 12, color: '#8E8E93', marginTop: 2 }}>24-hour times. A closing time earlier than opening means it closes after midnight.</Text>
                </View>
                {DAY_KEYS.map((k) => {
                  const d = settings.hours[k];
                  return (
                    <View key={k} style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: d.isOpen ? 12 : 0 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: '#0D0D0D' }}>{DAY_LABELS[k]}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <Text style={{ fontSize: 13, color: d.isOpen ? '#059669' : '#8E8E93' }}>{d.isOpen ? 'Open' : 'Closed'}</Text>
                          <Switch value={d.isOpen} onValueChange={(v) => patchDay(k, { isOpen: v })} trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }} thumbColor="#fff" />
                        </View>
                      </View>
                      {d.isOpen && (
                        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                          <View style={{ flex: 1 }}>
                            <Text style={S.label}>Opens</Text>
                            <TextInput style={S.input} value={d.open} onChangeText={(v) => patchDay(k, { open: v })} placeholder="09:00" placeholderTextColor="#C7C7CC" keyboardType="numbers-and-punctuation" />
                          </View>
                          <Text style={{ color: '#8E8E93', marginTop: 18 }}>—</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={S.label}>Closes</Text>
                            <TextInput style={S.input} value={d.close} onChangeText={(v) => patchDay(k, { close: v })} placeholder="21:00" placeholderTextColor="#C7C7CC" keyboardType="numbers-and-punctuation" />
                          </View>
                        </View>
                      )}
                    </View>
                  );
                })}
                <TouchableOpacity onPress={copyMondayToAll} style={{ padding: 16 }}>
                  <Text style={{ color: '#6B6CF4', fontSize: 13, fontWeight: '600' }}>Copy Monday to all days</Text>
                </TouchableOpacity>
              </View>

              <View style={S.card}>
                <View style={S.cardHead}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Pickup & Delivery</Text>
                </View>
                <SwitchRow label="Delivery" value={settings.deliveryEnabled} onChange={(v) => patch({ deliveryEnabled: v })} />
                <SwitchRow label="Pickup" hint="Customers collect from your store address." value={settings.pickupEnabled} onChange={(v) => patch({ pickupEnabled: v })} />
                <View style={{ padding: 16, gap: 16 }}>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <NumField label="Min order (₦)" value={minOrder} onChange={setMinOrder} placeholder="0" />
                    <NumField label="Prep (min)" value={String(settings.prepTimeMins)} onChange={(v) => patch({ prepTimeMins: Number(v) || 0 })} placeholder="20" />
                    <NumField label="Delivery (min)" value={String(settings.deliveryTimeMins)} onChange={(v) => patch({ deliveryTimeMins: Number(v) || 0 })} placeholder="30" />
                  </View>
                  <Text style={{ fontSize: 12, color: '#8E8E93' }}>Delivery fees come from Delivery Zones in Settings. Pickup is always free.</Text>
                </View>
              </View>

              <View style={S.card}>
                <View style={S.cardHead}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Scheduled Orders</Text>
                </View>
                <SwitchRow
                  label="Allow scheduled & pre-orders"
                  hint="Customers pick a future time within your opening hours, even while you're closed."
                  value={settings.scheduling.enabled} onChange={(v) => patchSched({ enabled: v })}
                  last={!settings.scheduling.enabled}
                />
                {settings.scheduling.enabled && (
                  <View style={{ padding: 16, flexDirection: 'row', gap: 12 }}>
                    <NumField label="Notice (min)" value={String(settings.scheduling.minLeadMins)} onChange={(v) => patchSched({ minLeadMins: Number(v) || 0 })} placeholder="60" />
                    <NumField label="Days ahead" value={String(settings.scheduling.maxDaysAhead)} onChange={(v) => patchSched({ maxDaysAhead: Number(v) || 1 })} placeholder="7" />
                    <NumField label="Slot (min)" value={String(settings.scheduling.slotIntervalMins)} onChange={(v) => patchSched({ slotIntervalMins: Number(v) || 30 })} placeholder="30" />
                  </View>
                )}
              </View>

              <TouchableOpacity
                onPress={handleSave} disabled={saving}
                style={{ backgroundColor: '#6B6CF4', borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
              >
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Save Settings</Text>}
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
