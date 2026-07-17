import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getAppointments, updateAppointmentStatus } from '../../../lib/firestore';
import type { Appointment, AppointmentStatus } from '@kuxtoma/core';

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  confirmed:   'Confirmed',
  in_progress: 'In Progress',
  completed:   'Completed',
  cancelled:   'Cancelled',
  no_show:     'No Show',
};

const STATUS_COLORS: Record<AppointmentStatus, { bg: string; text: string }> = {
  confirmed:   { bg: '#DBEAFE', text: '#1D4ED8' },
  in_progress: { bg: '#EDE9FE', text: '#6D28D9' },
  completed:   { bg: '#D1FAE5', text: '#065F46' },
  cancelled:   { bg: '#FEE2E2', text: '#B91C1C' },
  no_show:     { bg: '#F2F2F7', text: '#8E8E93' },
};

const STATUS_NEXT: Record<AppointmentStatus, AppointmentStatus[]> = {
  confirmed:   ['in_progress', 'cancelled', 'no_show'],
  in_progress: ['completed', 'no_show'],
  completed:   [],
  cancelled:   [],
  no_show:     [],
};

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

const ALL_FILTERS: (AppointmentStatus | 'all')[] = ['all', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'];

export default function SalonAppointmentsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState('');
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | 'all'>('all');
  const [expanded, setExpanded] = useState('');

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setAppointments(await getAppointments(s.id));
      setLoading(false);
    });
  }, [user]));

  async function handleStatusChange(appt: Appointment, status: AppointmentStatus) {
    setUpdating(appt.id);
    try {
      await updateAppointmentStatus(storeId, appt.id, status);
      setAppointments((prev) => prev.map((a) => a.id === appt.id ? { ...a, status } : a));
      Toast.show({ type: 'success', text1: `Status → ${STATUS_LABELS[status]}` });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update status' });
    } finally {
      setUpdating('');
    }
  }

  const filtered = statusFilter === 'all' ? appointments : appointments.filter((a) => a.status === statusFilter);

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity onPress={() => router.back()} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </TouchableOpacity>
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Salon</Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Appointments</Text>
          </View>
        </View>
      </SafeAreaView>

      <View style={{ flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
        {loading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color="#6B6CF4" />
          </View>
        ) : (
          <>
            {/* Status filter */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 52 }} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}>
              {ALL_FILTERS.map((s) => (
                <TouchableOpacity
                  key={s}
                  onPress={() => setStatusFilter(s)}
                  style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: statusFilter === s ? '#0D0D0D' : '#fff' }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: statusFilter === s ? '#fff' : '#8E8E93' }}>
                    {s === 'all' ? 'All' : STATUS_LABELS[s]}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
              {filtered.length === 0 ? (
                <View style={{ alignItems: 'center', padding: 40 }}>
                  <Ionicons name="calendar-outline" size={48} color="#C7C7CC" />
                  <Text style={{ fontSize: 17, fontWeight: '700', color: '#0D0D0D', marginTop: 16, marginBottom: 8 }}>No appointments</Text>
                  <Text style={{ fontSize: 14, color: '#8E8E93', textAlign: 'center' }}>Customer bookings will appear here.</Text>
                </View>
              ) : (
                filtered.map((appt) => {
                  const isExpanded = expanded === appt.id;
                  const sc = STATUS_COLORS[appt.status];
                  const nextStatuses = STATUS_NEXT[appt.status];
                  return (
                    <View key={appt.id} style={{ backgroundColor: '#fff', borderRadius: 16, marginBottom: 12, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 }}>
                      <TouchableOpacity onPress={() => setExpanded(isExpanded ? '' : appt.id)} style={{ padding: 16 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
                          <Text style={{ fontSize: 15, fontWeight: '700', color: '#0D0D0D', flex: 1 }}>{appt.serviceName}</Text>
                          <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: sc.bg, marginLeft: 8 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: sc.text }}>{STATUS_LABELS[appt.status]}</Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 13, color: '#8E8E93' }}>
                          {appt.customerName} · {formatDate(appt.date)} · {appt.startTime}–{appt.endTime}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0D0D0D' }}>₦{appt.servicePrice.toLocaleString()}</Text>
                          <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={14} color="#C7C7CC" />
                        </View>
                      </TouchableOpacity>

                      {isExpanded && (
                        <View style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', padding: 16 }}>
                          <View style={{ marginBottom: 12 }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#8E8E93', marginBottom: 6 }}>CUSTOMER</Text>
                            <Text style={{ fontSize: 14, color: '#0D0D0D', fontWeight: '600' }}>{appt.customerName}</Text>
                            <Text style={{ fontSize: 13, color: '#6B6CF4' }}>{appt.customerEmail}</Text>
                            {appt.customerPhone && <Text style={{ fontSize: 13, color: '#8E8E93' }}>{appt.customerPhone}</Text>}
                          </View>

                          {appt.customerNote && (
                            <View style={{ marginBottom: 12 }}>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#8E8E93', marginBottom: 4 }}>NOTE</Text>
                              <Text style={{ fontSize: 14, color: '#0D0D0D', fontStyle: 'italic' }}>"{appt.customerNote}"</Text>
                            </View>
                          )}

                          <View style={{ flexDirection: 'row', gap: 16, marginBottom: 12 }}>
                            <View>
                              <Text style={{ fontSize: 11, color: '#8E8E93' }}>Duration</Text>
                              <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>{appt.serviceDurationMinutes} min</Text>
                            </View>
                            <View>
                              <Text style={{ fontSize: 11, color: '#8E8E93' }}>Deposit</Text>
                              <Text style={{ fontSize: 14, fontWeight: '700', color: appt.depositPaid ? '#059669' : '#8E8E93' }}>
                                {appt.depositPaid ? `₦${appt.depositAmount.toLocaleString()} ✓` : 'Not paid'}
                              </Text>
                            </View>
                          </View>

                          {nextStatuses.length > 0 && (
                            <View>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#8E8E93', marginBottom: 8 }}>UPDATE STATUS</Text>
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                {nextStatuses.map((s) => (
                                  <TouchableOpacity
                                    key={s}
                                    onPress={() => handleStatusChange(appt, s)}
                                    disabled={updating === appt.id}
                                    style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: '#F2F2F7', opacity: updating === appt.id ? 0.5 : 1 }}
                                  >
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#0D0D0D' }}>{STATUS_LABELS[s]}</Text>
                                  </TouchableOpacity>
                                ))}
                              </View>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </>
        )}
      </View>
    </View>
  );
}
