import { useEffect, useState } from 'react';
import { View, Text, ScrollView, Switch } from 'react-native';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../lib/firestore';
import type { Store } from '@kuxtoma/core';
import { Card, Button, Input, Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PaymentSettingsScreen() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [enableBankTransfer, setEnableBankTransfer] = useState(false);
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [enableOnlinePayments, setEnableOnlinePayments] = useState(false);
  const [paystackPublicKey, setPaystackPublicKey] = useState('');
  const [paystackSecretKey, setPaystackSecretKey] = useState('');

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStore(s);
      setEnableBankTransfer(s.enableBankTransfer ?? false);
      setBankName(s.bankName ?? '');
      setBankAccountNumber(s.bankAccountNumber ?? '');
      setBankAccountName(s.bankAccountName ?? '');
      setEnableOnlinePayments(s.enableOnlinePayments ?? false);
      setPaystackPublicKey(s.paystackPublicKey ?? '');
      setPaystackSecretKey(s.paystackSecretKey ?? '');
      setLoading(false);
    }
    init();
  }, [user]);

  async function handleSave() {
    if (!store) return;
    setSaving(true);
    try {
      await updateStore(store.id, {
        enableBankTransfer,
        bankName: bankName.trim() || undefined,
        bankAccountNumber: bankAccountNumber.trim() || undefined,
        bankAccountName: bankAccountName.trim() || undefined,
        enableOnlinePayments,
        paystackPublicKey: paystackPublicKey.trim() || undefined,
        paystackSecretKey: paystackSecretKey.trim() || undefined,
      });
      Toast.show({ type: 'success', text1: 'Payment settings saved' });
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
        {/* Bank transfer */}
        <Card className="p-4">
          <View className="flex-row items-center justify-between mb-3">
            <View>
              <Text className="text-sm font-bold text-[#0A0A0A]">Bank Transfer</Text>
              <Text className="text-[11px] text-[#737373]">Accept manual bank transfers</Text>
            </View>
            <Switch
              value={enableBankTransfer}
              onValueChange={setEnableBankTransfer}
              trackColor={{ false: '#E5E5E5', true: '#0A0A0A' }}
              thumbColor="#fff"
            />
          </View>
          {enableBankTransfer && (
            <View className="gap-3">
              <Input label="Bank Name" value={bankName} onChangeText={setBankName} placeholder="e.g. Zenith Bank" />
              <Input label="Account Number" value={bankAccountNumber} onChangeText={setBankAccountNumber} keyboardType="number-pad" placeholder="10-digit account number" />
              <Input label="Account Name" value={bankAccountName} onChangeText={setBankAccountName} placeholder="Account holder name" />
            </View>
          )}
        </Card>

        {/* Online payments */}
        <Card className="p-4">
          <View className="flex-row items-center justify-between mb-3">
            <View>
              <Text className="text-sm font-bold text-[#0A0A0A]">Online Payments (Paystack)</Text>
              <Text className="text-[11px] text-[#737373]">Accept card payments via Paystack</Text>
            </View>
            <Switch
              value={enableOnlinePayments}
              onValueChange={setEnableOnlinePayments}
              trackColor={{ false: '#E5E5E5', true: '#0A0A0A' }}
              thumbColor="#fff"
            />
          </View>
          {enableOnlinePayments && (
            <View className="gap-3">
              <Input label="Paystack Public Key" value={paystackPublicKey} onChangeText={setPaystackPublicKey} placeholder="pk_live_..." autoCapitalize="none" />
              <Input label="Paystack Secret Key" value={paystackSecretKey} onChangeText={setPaystackSecretKey} placeholder="sk_live_..." autoCapitalize="none" secureTextEntry />
              <Text className="text-[10px] text-[#737373]">
                Find these in your Paystack dashboard → Settings → API Keys.
              </Text>
            </View>
          )}
        </Card>

        <Button onPress={handleSave} loading={saving}>Save Payment Settings</Button>
      </ScrollView>
    </SafeAreaView>
  );
}
