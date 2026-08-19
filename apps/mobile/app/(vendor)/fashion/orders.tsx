import { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, getCustomOrders, updateCustomOrderStatus } from '../../../lib/firestore';
import type { CustomOrder, CustomOrderStatus } from '@kuxtoma/core';

const STATUS_LABELS: Record<CustomOrderStatus, string> = {
  pending:            'Pending Deposit',
  deposit_paid:       'Deposit Paid',
  in_progress:        'In Progress',
  ready_for_fitting:  'Ready for Fitting',
  alterations:        'Alterations',
  completed:          'Completed',
  balance_paid:       'Balance Paid',
  delivered:          'Delivered',
  cancelled:          'Cancelled',
};

const STATUS_COLORS: Record<CustomOrderStatus, { bg: string; text: string }> = {
  pending:            { bg: '#FEF3C7', text: '#B45309' },
  deposit_paid:       { bg: '#DBEAFE', text: '#1D4ED8' },
  in_progress:        { bg: '#EDE9FE', text: '#6D28D9' },
  ready_for_fitting:  { bg: '#CFFAFE', text: '#0E7490' },
  alterations:        { bg: '#FFEDD5', text: '#C2410C' },
  completed:          { bg: '#D1FAE5', text: '#065F46' },
  balance_paid:       { bg: '#A7F3D0', text: '#064E3B' },
  delivered:          { bg: '#BBF7D0', text: '#14532D' },
  cancelled:          { bg: '#FEE2E2', text: '#B91C1C' },
};

const STATUS_FLOW: CustomOrderStatus[] = [
  'pending', 'deposit_paid', 'in_progress', 'ready_for_fitting',
  'alterations', 'completed', 'balance_paid', 'delivered',
];

function formatDate(ts: any) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const ALL_STATUSES: (CustomOrderStatus | 'all')[] = ['all', ...STATUS_FLOW, 'cancelled'];

export default function FashionOrdersScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [orders, setOrders] = useState<CustomOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState('');
  const [updating, setUpdating] = useState('');
  const [statusFilter, setStatusFilter] = useState<CustomOrderStatus | 'all'>('all');
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  useFocusEffect(useCallback(() => {
    if (!user) return;
    setLoading(true);
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setOrders(await getCustomOrders(s.id));
      setLoading(false);
    });
  }, [user]));

  async function handleStatusChange(order: CustomOrder, status: CustomOrderStatus) {
    setUpdating(order.id);
    try {
      const note = noteInputs[order.id] || undefined;
      await updateCustomOrderStatus(storeId, order.id, status, note);
      setOrders((prev) => prev.map((o) => o.id === order.id ? { ...o, status, designerNote: note ?? o.designerNote } : o));
      Toast.show({ type: 'success', text1: `Status → ${STATUS_LABELS[status]}` });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update status' });
    } finally {
      setUpdating('');
    }
  }

  const filtered = statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter);

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity onPress={() => router.back()} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </TouchableOpacity>
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>Fashion</Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Custom Orders</Text>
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
            {/* Status filter chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 52 }} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}>
              {ALL_STATUSES.map((s) => (
                <TouchableOpacity
                  key={s}
                  onPress={() => setStatusFilter(s)}
                  style={{
                    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20,
                    backgroundColor: statusFilter === s ? '#0D0D0D' : '#fff',
                  }}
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
                  <Ionicons name="clipboard-outline" size={48} color="#C7C7CC" />
                  <Text style={{ fontSize: 17, fontWeight: '700', color: '#0D0D0D', marginTop: 16, marginBottom: 8 }}>No orders found</Text>
                  <Text style={{ fontSize: 14, color: '#8E8E93', textAlign: 'center' }}>Custom orders from your storefront will appear here.</Text>
                </View>
              ) : (
                filtered.map((order) => {
                  const isExpanded = expanded === order.id;
                  const sc = STATUS_COLORS[order.status];
                  return (
                    <View key={order.id} style={{ backgroundColor: '#fff', borderRadius: 16, marginBottom: 12, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 }}>
                      {/* Summary row */}
                      <TouchableOpacity onPress={() => setExpanded(isExpanded ? '' : order.id)} style={{ padding: 16 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
                          <Text style={{ fontSize: 15, fontWeight: '700', color: '#0D0D0D', flex: 1 }}>{order.styleName}</Text>
                          <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: sc.bg, marginLeft: 8 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: sc.text }}>{STATUS_LABELS[order.status]}</Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 13, color: '#8E8E93' }}>
                          {order.customerName} · {order.fabricName} · ₦{order.totalPrice.toLocaleString()}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                          <Text style={{ fontSize: 11, color: '#C7C7CC' }}>{formatDate(order.createdAt)}</Text>
                          <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={14} color="#C7C7CC" />
                        </View>
                      </TouchableOpacity>

                      {isExpanded && (
                        <View style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', padding: 16 }}>

                          {/* Measurements */}
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#8E8E93', marginBottom: 8 }}>MEASUREMENTS</Text>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                            {Object.entries(order.measurements).map(([key, val]) => (
                              <View key={key} style={{ backgroundColor: '#F2F2F7', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 }}>
                                <Text style={{ fontSize: 10, color: '#8E8E93', marginBottom: 2 }}>{key}</Text>
                                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>{val}</Text>
                              </View>
                            ))}
                          </View>

                          {/* Customer note */}
                          {order.customerNote && (
                            <View style={{ marginBottom: 16 }}>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#8E8E93', marginBottom: 4 }}>CUSTOMER NOTE</Text>
                              <Text style={{ fontSize: 14, color: '#0D0D0D', fontStyle: 'italic' }}>"{order.customerNote}"</Text>
                            </View>
                          )}

                          {/* Payment summary */}
                          <View style={{ flexDirection: 'row', gap: 16, marginBottom: 16 }}>
                            <View>
                              <Text style={{ fontSize: 11, color: '#8E8E93' }}>Total</Text>
                              <Text style={{ fontSize: 15, fontWeight: '700', color: '#0D0D0D' }}>₦{order.totalPrice.toLocaleString()}</Text>
                            </View>
                            <View>
                              <Text style={{ fontSize: 11, color: '#8E8E93' }}>Deposit</Text>
                              <Text style={{ fontSize: 15, fontWeight: '700', color: order.depositPaid ? '#059669' : '#B45309' }}>
                                ₦{order.depositAmount.toLocaleString()} {order.depositPaid ? '✓' : '—'}
                              </Text>
                            </View>
                            <View>
                              <Text style={{ fontSize: 11, color: '#8E8E93' }}>Balance</Text>
                              <Text style={{ fontSize: 15, fontWeight: '700', color: order.balancePaid ? '#059669' : '#8E8E93' }}>
                                {order.balancePaid ? 'Paid ✓' : 'Unpaid'}
                              </Text>
                            </View>
                          </View>

                          {/* Designer note input */}
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#8E8E93', marginBottom: 6 }}>INTERNAL NOTE</Text>
                          <TextInput
                            style={{ borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 12, backgroundColor: '#F9F9F9', paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: '#0D0D0D', marginBottom: 16, minHeight: 60, textAlignVertical: 'top' }}
                            value={noteInputs[order.id] ?? order.designerNote ?? ''}
                            onChangeText={(v) => setNoteInputs((p) => ({ ...p, [order.id]: v }))}
                            placeholder="Private note for this order..."
                            placeholderTextColor="#C7C7CC"
                            multiline
                          />

                          {/* Status update */}
                          {order.status !== 'delivered' && order.status !== 'cancelled' && (
                            <View>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#8E8E93', marginBottom: 8 }}>UPDATE STATUS</Text>
                              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                                {([...STATUS_FLOW, 'cancelled'] as CustomOrderStatus[])
                                  .filter((s) => s !== order.status)
                                  .map((s) => (
                                    <TouchableOpacity
                                      key={s}
                                      onPress={() => handleStatusChange(order, s)}
                                      disabled={updating === order.id}
                                      style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: '#F2F2F7', opacity: updating === order.id ? 0.5 : 1 }}
                                    >
                                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#0D0D0D' }}>{STATUS_LABELS[s]}</Text>
                                    </TouchableOpacity>
                                  ))}
                              </ScrollView>
                            </View>
                          )}

                          {/* Contact */}
                          <View style={{ flexDirection: 'row', gap: 16, marginTop: 16, borderTopWidth: 1, borderTopColor: '#F2F2F7', paddingTop: 12 }}>
                            <Text style={{ fontSize: 13, color: '#6B6CF4', fontWeight: '600' }}>{order.customerEmail}</Text>
                            {order.customerPhone && (
                              <Text style={{ fontSize: 13, color: '#8E8E93' }}>{order.customerPhone}</Text>
                            )}
                          </View>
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
      </KeyboardAvoidingView>
    </View>
  );
}
