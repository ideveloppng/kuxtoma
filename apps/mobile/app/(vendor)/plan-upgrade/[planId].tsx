import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId, getPlatformPlans, getPlatformPaymentConfig,
  getActivePromosForPlan, uploadImage,
} from '../../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import { Card, Button, Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

const BILLING_PERIODS = [
  { key: 'monthly', label: 'Monthly', discount: 0 },
  { key: 'quarterly', label: 'Quarterly', discount: 5 },
  { key: 'annual', label: 'Annual', discount: 15 },
];

const WEB_BASE_URL = 'https://kuxtoma.com';

export default function PlanUpgradeScreen() {
  const { planId } = useLocalSearchParams<{ planId: string }>();
  const { user } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState<any>(null);
  const [plan, setPlan] = useState<any>(null);
  const [paymentConfig, setPaymentConfig] = useState<any>(null);
  const [promos, setPromos] = useState<any[]>([]);

  const [billingPeriod, setBillingPeriod] = useState('monthly');
  const [promoCode, setPromoCode] = useState('');
  const [promoApplied, setPromoApplied] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'bank_transfer'>('card');
  const [receipt, setReceipt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [payingWithCard, setPayingWithCard] = useState(false);

  useEffect(() => {
    async function init() {
      if (!user || !planId) return;
      const [s, pl, pc, pr] = await Promise.all([
        getStoreByVendorId(user.uid),
        getPlatformPlans(),
        getPlatformPaymentConfig(),
        getActivePromosForPlan(planId),
      ]);
      setStore(s);
      setPlan((pl as any[]).find(p => p.id === planId));
      setPaymentConfig(pc);
      setPromos(pr);
      setLoading(false);
    }
    init();
  }, [user, planId]);

  function applyPromo() {
    const found = promos.find(p => p.code.toUpperCase() === promoCode.trim().toUpperCase());
    if (!found) {
      Toast.show({ type: 'error', text1: 'Invalid promo code' });
      return;
    }
    setPromoApplied(found);
    Toast.show({ type: 'success', text1: 'Promo applied!' });
  }

  function computePrice() {
    if (!plan) return 0;
    const period = BILLING_PERIODS.find(b => b.key === billingPeriod);
    let base = billingPeriod === 'monthly' ? plan.monthlyPrice
      : billingPeriod === 'quarterly' ? plan.monthlyPrice * 3
      : plan.monthlyPrice * 12;
    const periodDiscount = base * (period?.discount ?? 0) / 100;
    base -= periodDiscount;
    if (promoApplied) {
      const promoDiscount = promoApplied.type === 'percentage'
        ? base * promoApplied.value / 100
        : promoApplied.value;
      base = Math.max(0, base - promoDiscount);
    }
    return base;
  }

  async function pickReceipt() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;
    const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.8 });
    if (!result.canceled) setReceipt(result.assets[0].uri);
  }

  async function handleCardPayment() {
    if (payingWithCard) return;
    // Open Paystack via web using in-app linking
    // For a proper Paystack WebView integration, use react-native-paystack-webview
    Alert.alert(
      'Card Payment',
      'Card payment will open in your browser. After completing payment, return here.',
      [
        {
          text: 'Continue',
          onPress: async () => {
            setPayingWithCard(true);
            try {
              const { Linking } = require('react-native');
              const params = new URLSearchParams({
                planId: planId ?? '',
                billingPeriod,
                vendorId: user!.uid,
                promoCode: promoApplied?.code ?? '',
              });
              await Linking.openURL(`${WEB_BASE_URL}/vendor/plan?${params.toString()}`);
            } catch {
              Toast.show({ type: 'error', text1: 'Could not open payment page' });
            } finally {
              setPayingWithCard(false);
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  }

  async function handleBankTransferSubmit() {
    if (!receipt) {
      Toast.show({ type: 'error', text1: 'Please upload payment receipt' });
      return;
    }
    setSaving(true);
    try {
      const receiptUrl = await uploadImage(receipt, `receipts/${user!.uid}_${Date.now()}.jpg`);
      await fetch(`${WEB_BASE_URL}/api/paystack/verify-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId: user!.uid,
          planId,
          billingPeriod,
          paymentMethod: 'bank_transfer',
          receiptUrl,
          promoCode: promoApplied?.code ?? '',
        }),
      });
      Toast.show({ type: 'success', text1: 'Receipt submitted — we will verify and activate your plan.' });
      router.back();
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to submit receipt' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;
  if (!plan) return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5] items-center justify-center">
      <Text className="text-sm text-[#737373]">Plan not found</Text>
    </SafeAreaView>
  );

  const price = computePrice();

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
        {/* Plan summary */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Upgrading to</Text>
          <Text className="text-2xl font-bold tracking-tight text-[#0A0A0A] capitalize">{planId}</Text>
          <Text className="text-3xl font-bold text-[#0A0A0A] mt-2">
            {formatCurrency(price)}
            <Text className="text-base font-normal text-[#737373]">/{billingPeriod === 'monthly' ? 'mo' : billingPeriod === 'quarterly' ? 'qtr' : 'yr'}</Text>
          </Text>
        </Card>

        {/* Billing period */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Billing Period</Text>
          <View className="gap-2">
            {BILLING_PERIODS.map(b => (
              <TouchableOpacity
                key={b.key}
                onPress={() => setBillingPeriod(b.key)}
                className={`flex-row items-center justify-between px-4 py-3 border ${billingPeriod === b.key ? 'border-[#0A0A0A] bg-[#F5F5F5]' : 'border-[#E5E5E5]'}`}
              >
                <Text className="text-sm font-bold text-[#0A0A0A]">{b.label}</Text>
                {b.discount > 0 && (
                  <View className="bg-green-100 px-2 py-0.5">
                    <Text className="text-[9px] font-bold uppercase tracking-widest text-green-700">Save {b.discount}%</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* Promo code */}
        {promos.length > 0 && (
          <Card className="p-4">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Promo Code</Text>
            {promoApplied ? (
              <View className="flex-row items-center justify-between bg-green-50 border border-green-200 px-3 py-2">
                <Text className="text-sm font-mono font-bold text-green-700">{promoApplied.code}</Text>
                <TouchableOpacity onPress={() => { setPromoApplied(null); setPromoCode(''); }}>
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-red-500">Remove</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View className="flex-row gap-2">
                <TextInput
                  value={promoCode}
                  onChangeText={setPromoCode}
                  placeholder="Enter promo code"
                  autoCapitalize="characters"
                  className="flex-1 border border-[#E5E5E5] px-3 py-2.5 text-sm font-mono text-[#0A0A0A]"
                />
                <TouchableOpacity
                  onPress={applyPromo}
                  className="bg-[#0A0A0A] px-4 py-2.5 justify-center"
                >
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-white">Apply</Text>
                </TouchableOpacity>
              </View>
            )}
          </Card>
        )}

        {/* Payment method */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Payment Method</Text>
          <View className="flex-row gap-2">
            {(['card', 'bank_transfer'] as const).map(m => (
              <TouchableOpacity
                key={m}
                onPress={() => setPaymentMethod(m)}
                className={`flex-1 py-2.5 items-center border ${paymentMethod === m ? 'bg-[#0A0A0A] border-[#0A0A0A]' : 'border-[#E5E5E5]'}`}
              >
                <Text className={`text-[10px] font-bold uppercase tracking-widest ${paymentMethod === m ? 'text-white' : 'text-[#737373]'}`}>
                  {m === 'card' ? 'Card' : 'Bank Transfer'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* Bank transfer details */}
        {paymentMethod === 'bank_transfer' && paymentConfig && (
          <Card className="p-4">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-amber-700 mb-3">Transfer Details</Text>
            <Text className="text-sm text-[#737373] mb-2">Transfer {formatCurrency(price)} to:</Text>
            <View className="bg-[#F5F5F5] p-3 gap-1">
              <Text className="text-sm font-bold text-[#0A0A0A]">{paymentConfig.bankName}</Text>
              <Text className="text-sm text-[#737373]">{paymentConfig.accountNumber}</Text>
              <Text className="text-sm text-[#737373]">{paymentConfig.accountName}</Text>
            </View>
            <Text className="text-[11px] text-[#737373] mt-2">Then upload your payment receipt below.</Text>
            {receipt ? (
              <View className="mt-3">
                <Text className="text-[10px] font-bold uppercase tracking-widest text-green-700 mb-1">Receipt uploaded</Text>
                <TouchableOpacity onPress={pickReceipt}>
                  <Text className="text-[11px] text-[#737373] underline">Change receipt</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                onPress={pickReceipt}
                className="mt-3 border border-dashed border-[#CCCCCC] py-4 items-center"
              >
                <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Upload Receipt</Text>
              </TouchableOpacity>
            )}
          </Card>
        )}

        {/* CTA */}
        {paymentMethod === 'card' ? (
          <Button onPress={handleCardPayment} loading={payingWithCard}>
            Pay {formatCurrency(price)} with Card
          </Button>
        ) : (
          <Button onPress={handleBankTransferSubmit} loading={saving} disabled={!receipt}>
            Submit Receipt
          </Button>
        )}
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
