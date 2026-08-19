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
import { getStoreByVendorId, getBlockedSlots, addBlockedSlot, deleteBlockedSlot } from '../../../lib/firestore';
import type { BlockedSlot } from '@kuxtoma/core';

const today = new Date().toISOString().split('T')[0];
const EMPTY = { date: today, from: '', to: '', reason: '', fullDay: true };

const S = {
  input: {
    borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12,
    backgroundColor: '#F9F9F9', paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#0D0D0D',
  } as const,
  label: { fontSize: 12, fontWeight: '700' as const, color: '#8E8E93', marginBottom: 6, letterSpacing: 0.5 },
};

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export default function SalonBlockedScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [slots, setSlots] = useState<BlockedSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState('');

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setSlots(await getBlockedSlots(s.id));
      setLoading(false);
    });
  }, [user]));

  async function handleAdd() {
    if (!draft.date) {
      Toast.show({ type: 'error', text1: 'Date is required' });
      return;
    }
    if (!draft.fullDay && (!draft.from || !draft.to)) {
      Toast.show({ type: 'error', text1: 'Enter both from and to times for a partial block' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        date: draft.date,
        from: draft.fullDay ? undefined : draft.from,
        to: draft.fullDay ? undefined : draft.to,
        reason: draft.reason.trim() || undefined,
      };
      const id = await addBlockedSlot(storeId, payload);
      setSlots((prev) => [{ id, storeId, ...payload } as BlockedSlot, ...prev]);
      Toast.show({ type: 'success', text1: 'Date blocked' });
      setShowForm(false);
      setDraft(EMPTY);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to block date' });
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(slot: BlockedSlot) {
    Alert.alert('Remove Block', `Remove the block for ${formatDate(slot.date)}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          setDeleting(slot.id);
          await deleteBlockedSlot(storeId, slot.id);
          setSlots((prev) => prev.filter((s) => s.id !== slot.id));
          setDeleting('');
          Toast.show({ type: 'success', text1: 'Block removed' });
        },
      },
    ]);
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
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Salon</Text>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Blocked Dates</Text>
            </View>
          </View>
          <TouchableOpacity onPress={() => setShowForm(true)} style={{ backgroundColor: '#6B6CF4', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 }}>
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>+ Block</Text>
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
            {slots.length === 0 ? (
              <View style={{ alignItems: 'center', padding: 40 }}>
                <Ionicons name="ban-outline" size={48} color="#C7C7CC" />
                <Text style={{ fontSize: 17, fontWeight: '700', color: '#0D0D0D', marginTop: 16, marginBottom: 8 }}>No blocked dates</Text>
                <Text style={{ fontSize: 14, color: '#8E8E93', textAlign: 'center', lineHeight: 22 }}>
                  Block dates when you're unavailable — holidays, personal days, or maintenance.
                </Text>
              </View>
            ) : (
              slots.map((slot) => (
                <View key={slot.id} style={{ backgroundColor: '#fff', borderRadius: 16, marginBottom: 10, padding: 16, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#FEE2E2', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                    <Ionicons name="ban-outline" size={18} color="#B91C1C" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: '#0D0D0D' }}>{formatDate(slot.date)}</Text>
                    <Text style={{ fontSize: 13, color: '#8E8E93' }}>
                      {slot.from && slot.to ? `${slot.from} – ${slot.to}` : 'Full day'}
                      {slot.reason ? ` · ${slot.reason}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => confirmDelete(slot)}
                    disabled={deleting === slot.id}
                    style={{ opacity: deleting === slot.id ? 0.4 : 1 }}
                  >
                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </View>

      {/* Add block modal */}
      <Modal visible={showForm} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowForm(false)}>
        <View style={{ flex: 1, backgroundColor: '#F2F2F7' }}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={{ backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0D0D0D' }}>Block a Date</Text>
            <TouchableOpacity onPress={() => setShowForm(false)}>
              <Ionicons name="close" size={24} color="#8E8E93" />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            <View>
              <Text style={S.label}>Date *</Text>
              <TextInput
                style={S.input}
                value={draft.date}
                onChangeText={(v) => setDraft((p) => ({ ...p, date: v }))}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#C7C7CC"
              />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Switch
                value={draft.fullDay}
                onValueChange={(v) => setDraft((p) => ({ ...p, fullDay: v }))}
                trackColor={{ false: '#E5E5EA', true: '#6B6CF4' }}
                thumbColor="#fff"
              />
              <Text style={{ fontSize: 15, color: '#0D0D0D', fontWeight: '600' }}>Full day block</Text>
            </View>
            {!draft.fullDay && (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={S.label}>From</Text>
                  <TextInput
                    style={S.input}
                    value={draft.from}
                    onChangeText={(v) => setDraft((p) => ({ ...p, from: v }))}
                    placeholder="09:00"
                    placeholderTextColor="#C7C7CC"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={S.label}>To</Text>
                  <TextInput
                    style={S.input}
                    value={draft.to}
                    onChangeText={(v) => setDraft((p) => ({ ...p, to: v }))}
                    placeholder="17:00"
                    placeholderTextColor="#C7C7CC"
                  />
                </View>
              </View>
            )}
            <View>
              <Text style={S.label}>Reason (optional)</Text>
              <TextInput
                style={S.input}
                value={draft.reason}
                onChangeText={(v) => setDraft((p) => ({ ...p, reason: v }))}
                placeholder="e.g. Public holiday, Personal day"
                placeholderTextColor="#C7C7CC"
              />
            </View>
          </ScrollView>
          <View style={{ padding: 16, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F2F2F7' }}>
            <TouchableOpacity onPress={handleAdd} disabled={saving} style={{ backgroundColor: '#6B6CF4', paddingVertical: 16, borderRadius: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Block Date</Text>}
            </TouchableOpacity>
          </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}
