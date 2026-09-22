import { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Image,
  Alert, ActivityIndicator, Linking, Dimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getOrder, updateOrderStatus } from '../../../lib/firestore';
import { formatCurrency, restaurantStatusLabel, restaurantStatusFlow, formatScheduledTime } from '@kuxtoma/core';
import type { Order, OrderStatus } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'pending_payment', label: 'Pending' },
  { key: 'paid',            label: 'Paid' },
  { key: 'processing',      label: 'Processing' },
  { key: 'shipped',         label: 'Shipped' },
  { key: 'delivered',       label: 'Delivered' },
];

const NEXT_ACTION: Record<string, { label: string; next: OrderStatus }> = {
  paid:       { label: 'Mark as Processing', next: 'processing' },
  processing: { label: 'Mark as Shipped',    next: 'shipped' },
  shipped:    { label: 'Mark as Delivered',  next: 'delivered' },
};

const STATUS_COLOR: Record<string, string> = {
  pending_payment: '#F59E0B',
  paid:            '#6B6CF4',
  processing:      '#6B6CF4',
  ready:           '#10B981',
  shipped:         '#6B6CF4',
  delivered:       '#10B981',
  cancelled:       '#EF4444',
};

function fmtDate(ts: any): string {
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function shortId(id: string) {
  return id.slice(-6).toUpperCase();
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text style={{
      color: '#8E8E93', fontSize: 10, fontWeight: '700',
      letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10,
    }}>
      {children}
    </Text>
  );
}

export default function OrderDetailScreen() {
  const { id, storeId } = useLocalSearchParams<{ id: string; storeId: string }>();
  const router  = useRouter();
  const [order, setOrder]     = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (id && storeId) getOrder(storeId, id).then(o => { setOrder(o); setLoading(false); });
  }, [id, storeId]);

  async function handleStatusUpdate(next: OrderStatus) {
    if (!order || !storeId) return;
    setUpdating(true);
    try {
      await updateOrderStatus(storeId, order.id, next);
      setOrder(prev => prev ? { ...prev, status: next } : null);
      Toast.show({
        type: 'success',
        text1: `Order marked as ${order.fulfillmentType ? restaurantStatusLabel(next, order.fulfillmentType) : next.replace(/_/g, ' ')}`,
      });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update status' });
    } finally { setUpdating(false); }
  }

  async function handleConfirmPayment() {
    if (!order || !storeId) return;
    Alert.alert('Confirm Payment', 'Have you received the bank transfer for this order?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          setUpdating(true);
          try {
            await updateOrderStatus(storeId, order.id, 'paid', { bankVerifiedAt: new Date().toISOString() });
            setOrder(prev => prev ? { ...prev, status: 'paid' } : null);
            Toast.show({ type: 'success', text1: 'Payment confirmed' });
          } catch {
            Toast.show({ type: 'error', text1: 'Failed to confirm payment' });
          } finally { setUpdating(false); }
        },
      },
    ]);
  }

  if (loading) return <Spinner />;
  if (!order) return (
    <View style={{ flex: 1, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#8E8E93', fontSize: 14 }}>Order not found</Text>
    </View>
  );

  const statusColor = STATUS_COLOR[order.status] ?? '#8E8E93';
  const isFood      = !!order.fulfillmentType;
  const isPickup    = order.fulfillmentType === 'pickup';
  // Food orders use their own flow (Preparing -> Ready/Out for delivery -> Collected/Delivered).
  const steps: { key: OrderStatus; label: string }[] = isFood
    ? (['pending_payment', ...restaurantStatusFlow(order.fulfillmentType)] as OrderStatus[])
        .map(k => ({ key: k, label: k === 'pending_payment' ? 'Pending' : restaurantStatusLabel(k, order.fulfillmentType) }))
    : STEPS;
  const flowStatus: OrderStatus = isFood && !isPickup && order.status === 'ready' ? 'processing' : order.status;
  const statusLabel = isFood
    ? restaurantStatusLabel(order.status, order.fulfillmentType)
    : order.status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const foodFlow    = isFood ? restaurantStatusFlow(order.fulfillmentType) : [];
  const foodNext    = isFood ? foodFlow[foodFlow.indexOf(flowStatus) + 1] : undefined;
  const nextAction  = isFood
    ? (foodNext && foodFlow.includes(flowStatus)
        ? { label: `Mark as ${restaurantStatusLabel(foodNext, order.fulfillmentType)}`, next: foodNext }
        : undefined)
    : NEXT_ACTION[order.status];
  const stepIndex   = steps.findIndex(s => s.key === flowStatus);
  const scheduledText = order.scheduledFor ? formatScheduledTime((order.scheduledFor as any).toDate()) : null;
  const isCancelled = order.status === 'cancelled';

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>

        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>

            {/* Nav row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{
                  width: 36, height: 36, borderRadius: 18,
                  backgroundColor: '#1C1C1E',
                  alignItems: 'center', justifyContent: 'center',
                  marginRight: 14,
                }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700', flex: 1 }}>Order Details</Text>
              <View style={{
                paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
                backgroundColor: statusColor + '22',
                borderWidth: 1,
                borderColor: statusColor + '55',
              }}>
                <Text style={{ color: statusColor, fontSize: 11, fontWeight: '700' }}>
                  {statusLabel}
                </Text>
              </View>
            </View>

            {/* Amount + meta */}
            <Text style={{ color: '#fff', fontSize: 34, fontWeight: '800', letterSpacing: -0.5 }}>
              {formatCurrency(order.total)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <Text style={{ color: '#8E8E93', fontSize: 13 }}>
                #{shortId(order.id)}
              </Text>
              <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: '#555' }} />
              <Text style={{ color: '#8E8E93', fontSize: 13 }}>
                {fmtDate(order.createdAt)}
              </Text>
              <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: '#555' }} />
              <Text style={{ color: '#8E8E93', fontSize: 13 }}>
                {order.paymentMethod?.replace(/_/g, ' ')}
              </Text>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1,
          backgroundColor: '#F2F2F7',
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingTop: 24,
          paddingHorizontal: 16,
          paddingBottom: 48,
          gap: 16,
        }}>

          {/* ── Status progress stepper ── */}
          {!isCancelled && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 20 }}>
              <SectionLabel>Order Progress</SectionLabel>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {steps.map((step, i) => {
                  const done    = i <= stepIndex;
                  const current = i === stepIndex;
                  const color   = done ? statusColor : '#E5E5E5';
                  return (
                    <View key={step.key} style={{ flex: 1, alignItems: 'center' }}>
                      {/* connector + dot row */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                        {/* Left line */}
                        {i > 0 && (
                          <View style={{
                            flex: 1, height: 2,
                            backgroundColor: i <= stepIndex ? statusColor : '#E5E5E5',
                          }} />
                        )}
                        {/* Dot */}
                        <View style={{
                          width: current ? 16 : 12,
                          height: current ? 16 : 12,
                          borderRadius: current ? 8 : 6,
                          backgroundColor: done ? statusColor : '#E5E5E5',
                          borderWidth: current ? 3 : 0,
                          borderColor: '#fff',
                          shadowColor: current ? statusColor : 'transparent',
                          shadowOffset: { width: 0, height: 0 },
                          shadowOpacity: current ? 0.5 : 0,
                          shadowRadius: 6,
                          elevation: current ? 4 : 0,
                        }} />
                        {/* Right line */}
                        {i < steps.length - 1 && (
                          <View style={{
                            flex: 1, height: 2,
                            backgroundColor: i < stepIndex ? statusColor : '#E5E5E5',
                          }} />
                        )}
                      </View>
                      {/* Label */}
                      <Text style={{
                        fontSize: 9, fontWeight: current ? '700' : '500',
                        color: done ? statusColor : '#C7C7CC',
                        marginTop: 6, textAlign: 'center',
                      }}>
                        {step.label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* ── Cancelled banner ── */}
          {isCancelled && (
            <View style={{
              backgroundColor: 'rgba(239,68,68,0.08)',
              borderRadius: 14,
              borderWidth: 1,
              borderColor: 'rgba(239,68,68,0.2)',
              padding: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}>
              <Ionicons name="close-circle-outline" size={22} color="#EF4444" />
              <Text style={{ color: '#EF4444', fontSize: 13, fontWeight: '600', flex: 1 }}>
                This order was cancelled
              </Text>
            </View>
          )}

          {/* ── Bank transfer pending ── */}
          {order.paymentMethod === 'bank_transfer' && order.status === 'pending_payment' && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 8,
                marginBottom: 14,
              }}>
                <View style={{
                  width: 32, height: 32, borderRadius: 10,
                  backgroundColor: 'rgba(245,158,11,0.1)',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  <Ionicons name="alert-circle-outline" size={18} color="#F59E0B" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#F59E0B', fontSize: 13, fontWeight: '700' }}>
                    Bank Transfer Pending
                  </Text>
                  <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 2 }}>
                    Verify the receipt below and confirm payment
                  </Text>
                </View>
              </View>
              {order.receiptUrl && (
                <TouchableOpacity
                  onPress={() => Linking.openURL(order.receiptUrl!)}
                  style={{ marginBottom: 14 }}
                >
                  <Image
                    source={{ uri: order.receiptUrl }}
                    style={{ width: '100%', height: 160, borderRadius: 12, backgroundColor: '#F2F2F7' }}
                    resizeMode="contain"
                  />
                  <Text style={{ color: '#8E8E93', fontSize: 10, marginTop: 4, textAlign: 'center' }}>
                    Tap receipt to open full size
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleConfirmPayment}
                disabled={updating}
                style={{
                  backgroundColor: '#F59E0B',
                  borderRadius: 14, paddingVertical: 14,
                  alignItems: 'center',
                }}
              >
                {updating
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>
                      Confirm Payment Received
                    </Text>
                }
              </TouchableOpacity>
            </View>
          )}

          {/* ── Order items ── */}
          <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
            <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 }}>
              <SectionLabel>Items ({order.items?.length ?? 0})</SectionLabel>
            </View>
            {order.items?.map((item, i) => (
              <View
                key={i}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  borderTopWidth: 1,
                  borderTopColor: '#F2F2F7',
                }}
              >
                {item.imageUrl ? (
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: '#F2F2F7', marginRight: 12 }}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={{
                    width: 52, height: 52, borderRadius: 10,
                    backgroundColor: '#F2F2F7',
                    alignItems: 'center', justifyContent: 'center',
                    marginRight: 12,
                  }}>
                    <Ionicons name="cube-outline" size={20} color="#C7C7CC" />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
                    {item.productName}
                  </Text>
                  {item.variantLabel && (
                    <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 1 }}>{item.variantLabel}</Text>
                  )}
                  {item.modifiers?.map((m, mi) => (
                    <Text key={mi} style={{ color: '#8E8E93', fontSize: 11, marginTop: 1 }}>
                      + {m.optionName}{m.price > 0 ? ` (${formatCurrency(m.price)})` : ''}
                    </Text>
                  ))}
                  {item.note ? (
                    <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 1, fontStyle: 'italic' }}>“{item.note}”</Text>
                  ) : null}
                  <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 2 }}>
                    {item.quantity} × {formatCurrency(item.price)}
                  </Text>
                </View>
                <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '700' }}>
                  {formatCurrency(item.price * item.quantity)}
                </Text>
              </View>
            ))}

            {/* Totals */}
            <View style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: '#8E8E93', fontSize: 12 }}>Subtotal</Text>
                <Text style={{ color: '#0D0D0D', fontSize: 12, fontWeight: '600' }}>{formatCurrency(order.subtotal)}</Text>
              </View>
              {(order.shippingFee ?? 0) > 0 && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#8E8E93', fontSize: 12 }}>Shipping</Text>
                  <Text style={{ color: '#0D0D0D', fontSize: 12, fontWeight: '600' }}>{formatCurrency(order.shippingFee!)}</Text>
                </View>
              )}
              {(order.discountAmount ?? 0) > 0 && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#8E8E93', fontSize: 12 }}>Discount</Text>
                  <Text style={{ color: '#10B981', fontSize: 12, fontWeight: '600' }}>−{formatCurrency(order.discountAmount!)}</Text>
                </View>
              )}
              <View style={{
                flexDirection: 'row', justifyContent: 'space-between',
                borderTopWidth: 1, borderTopColor: '#F2F2F7', paddingTop: 8, marginTop: 2,
              }}>
                <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>Total</Text>
                <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '800' }}>{formatCurrency(order.total)}</Text>
              </View>
            </View>
          </View>

          {/* ── Customer ── */}
          <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
            <SectionLabel>Customer</SectionLabel>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{
                width: 42, height: 42, borderRadius: 21,
                backgroundColor: '#EEF0FF',
                alignItems: 'center', justifyContent: 'center',
              }}>
                <Ionicons name="person-outline" size={18} color="#6B6CF4" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '600' }}>
                  {order.customerName || 'Guest'}
                </Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 1 }}>{order.customerEmail}</Text>
              </View>
            </View>
          </View>

          {/* ── Restaurant: type, schedule, customer note ── */}
          {isFood && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 8 }}>
              <SectionLabel>Order Details</SectionLabel>
              <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '600' }}>{isPickup ? 'Pickup' : 'Delivery'}</Text>
              {scheduledText ? (
                <Text style={{ color: '#D97706', fontSize: 13, fontWeight: '700' }}>Scheduled for {scheduledText}</Text>
              ) : (
                <Text style={{ color: '#8E8E93', fontSize: 13 }}>As soon as possible</Text>
              )}
              {order.orderNote ? (
                <Text style={{ color: '#3C3C43', fontSize: 13, lineHeight: 19 }}>Note: {order.orderNote}</Text>
              ) : null}
            </View>
          )}

          {/* ── Delivery address ── */}
          {order.shippingAddress && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
              <SectionLabel>{isPickup ? 'Pickup Customer' : 'Delivery Address'}</SectionLabel>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={{
                  width: 42, height: 42, borderRadius: 21,
                  backgroundColor: '#ECFDF5',
                  alignItems: 'center', justifyContent: 'center',
                  marginTop: 2,
                }}>
                  <Ionicons name="location-outline" size={18} color="#10B981" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '600' }}>
                    {order.shippingAddress.fullName}
                  </Text>
                  {!isPickup && (
                    <>
                      <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 3, lineHeight: 18 }}>
                        {order.shippingAddress.address}
                      </Text>
                      <Text style={{ color: '#8E8E93', fontSize: 12 }}>
                        {order.shippingAddress.city}, {order.shippingAddress.state}
                      </Text>
                    </>
                  )}
                  {order.shippingAddress.phone && (
                    <TouchableOpacity
                      onPress={() => Linking.openURL(`tel:${order.shippingAddress!.phone}`)}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}
                    >
                      <Ionicons name="call-outline" size={13} color="#6B6CF4" />
                      <Text style={{ color: '#6B6CF4', fontSize: 12, fontWeight: '600' }}>
                        {order.shippingAddress.phone}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          )}

          {/* ── Status update action ── */}
          {nextAction && (
            <TouchableOpacity
              onPress={() => handleStatusUpdate(nextAction.next)}
              disabled={updating}
              style={{
                backgroundColor: '#6B6CF4',
                borderRadius: 16,
                paddingVertical: 16,
                alignItems: 'center',
                shadowColor: '#6B6CF4',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.35,
                shadowRadius: 12,
                elevation: 8,
              }}
            >
              {updating
                ? <ActivityIndicator color="#fff" />
                : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>
                    {nextAction.label}
                  </Text>
              }
            </TouchableOpacity>
          )}

        </View>
      </ScrollView>
    </View>
  );
}
