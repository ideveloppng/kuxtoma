import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, Alert, ActivityIndicator, Linking } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getOrder, updateOrderStatus } from '../../../lib/firestore';
import { formatCurrency, formatDate } from '@kuxtoma/core';
import type { Order, OrderStatus } from '@kuxtoma/core';
import { Badge, Card, Spinner, Button } from '../../../components/ui';
import { orderStatusBadge } from '../../../components/ui/Badge';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

const STATUS_FLOW: OrderStatus[] = ['paid', 'processing', 'shipped', 'delivered'];

const NEXT_STATUS: Record<string, { label: string; next: OrderStatus }> = {
  paid:        { label: 'Mark as Processing', next: 'processing' },
  processing:  { label: 'Mark as Shipped', next: 'shipped' },
  shipped:     { label: 'Mark as Delivered', next: 'delivered' },
};

export default function OrderDetailScreen() {
  const { id, storeId } = useLocalSearchParams<{ id: string; storeId: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (id && storeId) {
      getOrder(storeId, id).then(o => { setOrder(o); setLoading(false); });
    }
  }, [id, storeId]);

  async function handleStatusUpdate(next: OrderStatus) {
    if (!order || !storeId) return;
    setUpdating(true);
    try {
      await updateOrderStatus(storeId, order.id, next);
      setOrder(prev => prev ? { ...prev, status: next } : null);
      Toast.show({ type: 'success', text1: `Order marked as ${next.replace('_', ' ')}` });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update status' });
    } finally {
      setUpdating(false);
    }
  }

  async function handleConfirmPayment() {
    if (!order || !storeId) return;
    Alert.alert('Confirm Payment', 'Confirm you have received the bank transfer for this order?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm', onPress: async () => {
          setUpdating(true);
          try {
            await updateOrderStatus(storeId, order.id, 'paid', { bankVerifiedAt: new Date().toISOString() });
            setOrder(prev => prev ? { ...prev, status: 'paid' } : null);
            Toast.show({ type: 'success', text1: 'Payment confirmed' });
          } catch {
            Toast.show({ type: 'error', text1: 'Failed to confirm payment' });
          } finally {
            setUpdating(false);
          }
        },
      },
    ]);
  }

  if (loading) return <Spinner />;
  if (!order) return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5] items-center justify-center">
      <Text className="text-sm text-[#737373]">Order not found</Text>
    </SafeAreaView>
  );

  const nextAction = NEXT_STATUS[order.status];

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        {/* Status */}
        <Card className="p-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA]">
              {formatDate(order.createdAt as any)}
            </Text>
            <Badge variant={orderStatusBadge(order.status)}>
              {order.status.replace(/_/g, ' ')}
            </Badge>
          </View>
          <Text className="text-xl font-bold tracking-tight text-[#0A0A0A]">{formatCurrency(order.total)}</Text>
          <Text className="text-[11px] text-[#737373] mt-0.5">
            {order.paymentMethod?.replace('_', ' ')} · {order.items?.length} item{order.items?.length !== 1 ? 's' : ''}
          </Text>
        </Card>

        {/* Bank transfer confirm */}
        {order.paymentMethod === 'bank_transfer' && order.status === 'pending_payment' && (
          <Card className="p-4">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-amber-700 mb-2">
              Bank Transfer Pending
            </Text>
            {order.receiptUrl && (
              <TouchableOpacity onPress={() => Linking.openURL(order.receiptUrl!)} className="mb-3">
                <Image source={{ uri: order.receiptUrl }} className="w-full h-40 bg-[#F5F5F5]" resizeMode="contain" />
                <Text className="text-[10px] text-[#737373] mt-1">Tap to view receipt</Text>
              </TouchableOpacity>
            )}
            <Button onPress={handleConfirmPayment} loading={updating}>
              Confirm Payment Received
            </Button>
          </Card>
        )}

        {/* Next action */}
        {nextAction && (
          <Button onPress={() => handleStatusUpdate(nextAction.next)} loading={updating}>
            {nextAction.label}
          </Button>
        )}

        {/* Items */}
        <Card>
          <View className="px-4 py-3 border-b border-[#F0F0F0]">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Items</Text>
          </View>
          {order.items?.map((item, i) => (
            <View key={i} className={`flex-row items-center p-4 ${i < (order.items?.length ?? 0) - 1 ? 'border-b border-[#F0F0F0]' : ''}`}>
              {item.imageUrl && (
                <Image source={{ uri: item.imageUrl }} className="w-12 h-12 bg-[#F5F5F5] mr-3" />
              )}
              <View className="flex-1">
                <Text className="text-sm font-bold text-[#0A0A0A]" numberOfLines={1}>{item.productName}</Text>
                {item.variantLabel && <Text className="text-[10px] text-[#737373]">{item.variantLabel}</Text>}
                <Text className="text-[11px] text-[#737373] mt-0.5">
                  {item.quantity} × {formatCurrency(item.price)}
                </Text>
              </View>
              <Text className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(item.price * item.quantity)}</Text>
            </View>
          ))}
          <View className="px-4 py-3 border-t border-[#E5E5E5] flex-row justify-between">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Subtotal</Text>
            <Text className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(order.subtotal)}</Text>
          </View>
          {(order.shippingFee ?? 0) > 0 && (
            <View className="px-4 pb-3 flex-row justify-between">
              <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Shipping</Text>
              <Text className="text-sm text-[#0A0A0A]">{formatCurrency(order.shippingFee!)}</Text>
            </View>
          )}
          {(order.discountAmount ?? 0) > 0 && (
            <View className="px-4 pb-3 flex-row justify-between">
              <Text className="text-[10px] font-bold uppercase tracking-widest text-green-700">Discount</Text>
              <Text className="text-sm text-green-700">−{formatCurrency(order.discountAmount!)}</Text>
            </View>
          )}
          <View className="px-4 py-3 border-t border-[#E5E5E5] flex-row justify-between">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Total</Text>
            <Text className="text-base font-bold text-[#0A0A0A]">{formatCurrency(order.total)}</Text>
          </View>
        </Card>

        {/* Shipping address */}
        {order.shippingAddress && (
          <Card className="p-4">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Delivery Address</Text>
            <Text className="text-sm font-bold text-[#0A0A0A]">{order.shippingAddress.fullName}</Text>
            <Text className="text-sm text-[#737373]">{order.shippingAddress.address}</Text>
            <Text className="text-sm text-[#737373]">{order.shippingAddress.city}, {order.shippingAddress.state}</Text>
            <Text className="text-sm text-[#737373]">{order.shippingAddress.phone}</Text>
          </Card>
        )}

        {/* Customer */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Customer</Text>
          <Text className="text-sm font-bold text-[#0A0A0A]">{order.customerName}</Text>
          <Text className="text-sm text-[#737373]">{order.customerEmail}</Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
