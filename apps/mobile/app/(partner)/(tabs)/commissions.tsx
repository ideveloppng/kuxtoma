import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuth } from '../../../context/AuthContext';
import {
  getInfluencer, getInfluencerCommissionsByInfluencer,
  getReferralWithdrawalsByVendor, createReferralWithdrawal,
} from '../../../lib/firestore';
import { formatCurrency, formatDate } from '@kuxtoma/core';
import type { InfluencerCommission, ReferralWithdrawal } from '@kuxtoma/core';
import { Badge, Card, Spinner, EmptyState, Button } from '../../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

const TABS = [
  { key: 'commissions', label: 'Commissions' },
  { key: 'withdrawals', label: 'Withdrawals' },
];

export default function CommissionsScreen() {
  const { user } = useAuth();
  const [tab, setTab] = useState('commissions');
  const [commissions, setCommissions] = useState<InfluencerCommission[]>([]);
  const [withdrawals, setWithdrawals] = useState<ReferralWithdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ bankName: '', accountNumber: '', accountName: '', amount: '' });

  useEffect(() => {
    async function init() {
      if (!user) return;
      const [comms, wds] = await Promise.all([
        getInfluencerCommissionsByInfluencer(user.uid),
        getReferralWithdrawalsByVendor(user.uid),
      ]);
      setCommissions(comms as InfluencerCommission[]);
      setWithdrawals(wds);
      setLoading(false);
    }
    init();
  }, [user]);

  const confirmedAmount = commissions.filter(c => c.status === 'confirmed').reduce((s, c) => s + c.commissionAmount, 0);
  const pendingWithdrawn = withdrawals.filter(w => w.status === 'pending').reduce((s, w) => s + w.amount, 0);
  const available = confirmedAmount - pendingWithdrawn;

  async function handleWithdraw() {
    if (!form.bankName || !form.accountNumber || !form.accountName || !form.amount) {
      Toast.show({ type: 'error', text1: 'All fields are required' });
      return;
    }
    const amount = parseFloat(form.amount);
    if (amount > available) {
      Toast.show({ type: 'error', text1: 'Amount exceeds available balance' });
      return;
    }
    setSaving(true);
    try {
      await createReferralWithdrawal({
        vendorId: user!.uid,
        amount,
        bankName: form.bankName,
        accountNumber: form.accountNumber,
        accountName: form.accountName,
      } as any);
      Toast.show({ type: 'success', text1: 'Withdrawal requested' });
      setShowForm(false);
      setForm({ bankName: '', accountNumber: '', accountName: '', amount: '' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to submit' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {/* Balance header */}
      <View className="bg-white border-b border-[#E5E5E5] px-4 py-4">
        <View className="flex-row gap-4 mb-3">
          <View>
            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Available</Text>
            <Text className="text-xl font-bold text-[#0A0A0A]">{formatCurrency(available)}</Text>
          </View>
          <View>
            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Confirmed</Text>
            <Text className="text-xl font-bold text-green-700">{formatCurrency(confirmedAmount)}</Text>
          </View>
        </View>
        {available > 0 && !showForm && (
          <TouchableOpacity onPress={() => setShowForm(true)} className="bg-[#0A0A0A] py-2.5 items-center">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-white">Request Withdrawal</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Withdrawal form */}
      {showForm && (
        <View className="bg-white border-b border-[#E5E5E5] px-4 py-4 gap-3">
          {[
            { key: 'bankName', placeholder: 'Bank Name', keyboard: 'default' },
            { key: 'accountNumber', placeholder: 'Account Number', keyboard: 'number-pad' },
            { key: 'accountName', placeholder: 'Account Name', keyboard: 'default' },
            { key: 'amount', placeholder: `Amount (Available: ${formatCurrency(available)})`, keyboard: 'decimal-pad' },
          ].map(({ key, placeholder, keyboard }) => (
            <TextInput
              key={key}
              value={(form as any)[key]}
              onChangeText={v => setForm(prev => ({ ...prev, [key]: v }))}
              placeholder={placeholder}
              keyboardType={keyboard as any}
              className="border border-[#E5E5E5] px-3 py-2.5 text-sm text-[#0A0A0A]"
            />
          ))}
          <View className="flex-row gap-2">
            <Button onPress={handleWithdraw} loading={saving} className="flex-1">Submit</Button>
            <TouchableOpacity onPress={() => setShowForm(false)} className="flex-1 border border-[#E5E5E5] py-3.5 items-center">
              <Text className="text-[11px] font-bold uppercase tracking-widest text-[#737373]">Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Tab switcher */}
      <View className="bg-white border-b border-[#E5E5E5]">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10, gap: 6 }}>
          {TABS.map(t => (
            <TouchableOpacity
              key={t.key}
              onPress={() => setTab(t.key)}
              className={`px-3 py-1.5 ${tab === t.key ? 'bg-[#0A0A0A]' : 'bg-[#F5F5F5]'}`}
            >
              <Text className={`text-[10px] font-bold uppercase tracking-widest ${tab === t.key ? 'text-white' : 'text-[#737373]'}`}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {tab === 'commissions' ? (
        <FlatList
          data={commissions}
          keyExtractor={c => c.id}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
          ListEmptyComponent={<EmptyState title="No commissions yet" description="Commissions appear after vendors you referred subscribe." />}
          renderItem={({ item: c }) => (
            <Card className="p-4">
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-1 mr-3">
                  <Text className="text-sm font-bold text-[#0A0A0A]">{c.storeName}</Text>
                  <Text className="text-[11px] text-[#737373] mt-0.5">{c.planId} · {formatDate(c.createdAt as any)}</Text>
                </View>
                <Badge variant={c.status === 'paid' ? 'success' : c.status === 'confirmed' ? 'info' : c.status === 'voided' ? 'error' : 'warning'}>
                  {c.status}
                </Badge>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[11px] text-[#737373]">{Math.round(c.commissionRate * 100)}% of {formatCurrency(c.netAmountPaid)}</Text>
                <Text className="text-sm font-bold text-green-700">{formatCurrency(c.commissionAmount)}</Text>
              </View>
            </Card>
          )}
        />
      ) : (
        <FlatList
          data={withdrawals}
          keyExtractor={w => w.id}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}
          ListEmptyComponent={<EmptyState title="No withdrawals yet" description="Withdrawal requests will appear here." />}
          renderItem={({ item: wd }) => (
            <Card className="p-4">
              <View className="flex-row items-center justify-between">
                <View className="flex-1">
                  <Text className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(wd.amount)}</Text>
                  <Text className="text-[11px] text-[#737373] mt-0.5">{formatDate(wd.createdAt as any)}</Text>
                </View>
                <Badge variant={wd.status === 'paid' ? 'success' : wd.status === 'rejected' ? 'error' : 'warning'}>
                  {wd.status}
                </Badge>
              </View>
            </Card>
          )}
        />
      )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
