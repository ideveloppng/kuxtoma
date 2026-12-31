import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Switch, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore, saveStorePaymentSecrets } from '../../../lib/firestore';
import type { Store } from '@kuxtoma/core';
import { Spinner } from '../../../components/ui';
import Toast from 'react-native-toast-message';

function Field({ label, value, onChangeText, placeholder, keyboardType, secureTextEntry, autoCapitalize }: {
  label: string; value: string; onChangeText: (v: string) => void;
  placeholder?: string; keyboardType?: any; secureTextEntry?: boolean; autoCapitalize?: any;
}) {
  return (
    <View>
      <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#C7C7CC"
        keyboardType={keyboardType ?? 'default'}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize ?? 'none'}
        style={{ backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, color: '#0D0D0D' }}
      />
    </View>
  );
}

export default function PaymentSettingsScreen() {
  const { user } = useAuth();
  const router = useRouter();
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
      setLoading(false);
    }
    init();
  }, [user]);

  async function handleSave() {
    if (!store) return;
    setSaving(true);
    try {
      const newSecretKey = paystackSecretKey.trim();
      if (newSecretKey) await saveStorePaymentSecrets(store.id, { paystackSecretKey: newSecretKey });
      await updateStore(store.id, {
        enableBankTransfer,
        bankName: bankName.trim() || undefined,
        bankAccountNumber: bankAccountNumber.trim() || undefined,
        bankAccountName: bankAccountName.trim() || undefined,
        enableOnlinePayments,
        paystackPublicKey: paystackPublicKey.trim() || undefined,
      });
      setPaystackSecretKey('');
      Toast.show({ type: 'success', text1: 'Payment settings saved!' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">

          {/* ── Dark header ── */}
          <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
            <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity
                  onPress={() => router.back()}
                  style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
                >
                  <Ionicons name="arrow-back" size={18} color="#fff" />
                </TouchableOpacity>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Payment Methods</Text>
              </View>
            </View>
          </SafeAreaView>

          {/* ── Light body ── */}
          <View style={{
            flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
            paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 20,
          }}>

            {/* Bank Transfer */}
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Bank Transfer
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                    <Ionicons name="business-outline" size={18} color="#10B981" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>Accept Bank Transfers</Text>
                    <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 1 }}>Customers pay directly to your account</Text>
                  </View>
                  <Switch
                    value={enableBankTransfer}
                    onValueChange={setEnableBankTransfer}
                    trackColor={{ false: '#E5E5E5', true: '#10B981' }}
                    thumbColor="#fff"
                  />
                </View>
                {enableBankTransfer && (
                  <View style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', padding: 16, gap: 14 }}>
                    <Field label="Bank Name" value={bankName} onChangeText={setBankName} placeholder="e.g. Zenith Bank" autoCapitalize="words" />
                    <Field label="Account Number" value={bankAccountNumber} onChangeText={setBankAccountNumber} placeholder="10-digit account number" keyboardType="number-pad" />
                    <Field label="Account Name" value={bankAccountName} onChangeText={setBankAccountName} placeholder="Account holder name" autoCapitalize="words" />
                  </View>
                )}
              </View>
            </View>

            {/* Online Payments */}
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Online Payments
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                    <Ionicons name="card-outline" size={18} color="#6B6CF4" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>Paystack</Text>
                    <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 1 }}>Accept card & mobile money payments</Text>
                  </View>
                  <Switch
                    value={enableOnlinePayments}
                    onValueChange={setEnableOnlinePayments}
                    trackColor={{ false: '#E5E5E5', true: '#6B6CF4' }}
                    thumbColor="#fff"
                  />
                </View>
                {enableOnlinePayments && (
                  <View style={{ borderTopWidth: 1, borderTopColor: '#F2F2F7', padding: 16, gap: 14 }}>
                    <Field label="Public Key" value={paystackPublicKey} onChangeText={setPaystackPublicKey} placeholder="pk_live_…" />
                    <Field label="Secret Key" value={paystackSecretKey} onChangeText={setPaystackSecretKey} placeholder="sk_live_…" secureTextEntry />
                    <View style={{ backgroundColor: '#F2F2F7', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
                      <Text style={{ color: '#8E8E93', fontSize: 12, lineHeight: 18 }}>
                        Find your API keys in your Paystack dashboard → Settings → API Keys. For safety, a saved secret key is never shown here. Leave it blank to keep the one you saved.
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            </View>

            {/* Save */}
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={{ backgroundColor: '#6B6CF4', borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
            >
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{saving ? 'Saving…' : 'Save Payment Settings'}</Text>
            </TouchableOpacity>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
