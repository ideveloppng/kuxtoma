import { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, Share, Clipboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  getStoreByVendorId, ensureReferralCode,
  getReferralsByVendor, createReferralWithdrawal, getReferralWithdrawalsByVendor,
} from '../../lib/firestore';
import { formatCurrency, formatDate } from '@kuxtoma/core';
import type { Referral, ReferralWithdrawal } from '@kuxtoma/core';
import { Card, Spinner, SectionHeader, Button, Badge } from '../../components/ui';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ReferralsScreen() {
  const { user } = useAuth();
  const [referralCode, setReferralCode] = useState('');
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [withdrawals, setWithdrawals] = useState<ReferralWithdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [withdrawForm, setWithdrawForm] = useState({ bankName: '', accountNumber: '', accountName: '', amount: '' });

  useEffect(() => {
    async function init() {
      if (!user) return;
      const [code, refs, wds] = await Promise.all([
        ensureReferralCode(user.uid),
        getReferralsByVendor(user.uid),
        getReferralWithdrawalsByVendor(user.uid),
      ]);
      setReferralCode(code);
      setReferrals(refs);
      setWithdrawals(wds);
      setLoading(false);
    }
    init();
  }, [user]);

  const totalEarned = referrals.reduce((s, r) => s + ((r as any).commission ?? 0), 0);
  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending').reduce((s, w) => s + w.amount, 0);
  const available = totalEarned - pendingWithdrawals;

  const referralLink = `https://kuxtoma.com/register?ref=${referralCode}`;

  async function handleShare() {
    try {
      await Share.share({ message: `Join Kuxtoma and build your own online store! Use my referral link: ${referralLink}` });
    } catch { /* ignored */ }
  }

  function handleCopy() {
    Clipboard.setString(referralLink);
    Toast.show({ type: 'success', text1: 'Link copied!' });
  }

  async function handleWithdraw() {
    if (!withdrawForm.bankName || !withdrawForm.accountNumber || !withdrawForm.accountName || !withdrawForm.amount) {
      Toast.show({ type: 'error', text1: 'All fields are required' });
      return;
    }
    const amount = parseFloat(withdrawForm.amount);
    if (amount > available) {
      Toast.show({ type: 'error', text1: 'Amount exceeds available balance' });
      return;
    }
    setSaving(true);
    try {
      await createReferralWithdrawal({
        vendorId: user!.uid,
        amount,
        bankName: withdrawForm.bankName,
        accountNumber: withdrawForm.accountNumber,
        accountName: withdrawForm.accountName,
      } as any);
      Toast.show({ type: 'success', text1: 'Withdrawal request submitted' });
      setShowWithdraw(false);
      setWithdrawForm({ bankName: '', accountNumber: '', accountName: '', amount: '' });
      setWithdrawals(prev => [
        { id: Date.now().toString(), vendorId: user!.uid, amount, status: 'pending', createdAt: null as any, bankName: withdrawForm.bankName, accountNumber: withdrawForm.accountNumber, accountName: withdrawForm.accountName },
        ...prev,
      ]);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to submit withdrawal' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        {/* Referral link */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Your Referral Link</Text>
          <View className="bg-[#F5F5F5] px-3 py-2.5 mb-3">
            <Text className="text-sm font-mono text-[#0A0A0A]" numberOfLines={1}>{referralLink}</Text>
          </View>
          <View className="flex-row gap-2">
            <TouchableOpacity
              onPress={handleCopy}
              className="flex-1 border border-[#E5E5E5] py-3 items-center flex-row justify-center gap-2"
            >
              <Ionicons name="copy-outline" size={14} color="#737373" />
              <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Copy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleShare}
              className="flex-1 bg-[#0A0A0A] py-3 items-center flex-row justify-center gap-2"
            >
              <Ionicons name="share-outline" size={14} color="#fff" />
              <Text className="text-[10px] font-bold uppercase tracking-widest text-white">Share</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Stats */}
        <View className="flex-row gap-3">
          <Card className="flex-1 p-4">
            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Total Earned</Text>
            <Text className="text-lg font-bold text-[#0A0A0A] mt-1">{formatCurrency(totalEarned)}</Text>
          </Card>
          <Card className="flex-1 p-4">
            <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Available</Text>
            <Text className="text-lg font-bold text-[#0A0A0A] mt-1">{formatCurrency(available)}</Text>
          </Card>
        </View>

        {/* Withdrawal */}
        {available > 0 && !showWithdraw && (
          <Button onPress={() => setShowWithdraw(true)}>Request Withdrawal</Button>
        )}
        {showWithdraw && (
          <Card className="p-4 gap-3">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Withdrawal Request</Text>
            {[
              { key: 'bankName', label: 'Bank Name', placeholder: 'e.g. Zenith Bank' },
              { key: 'accountNumber', label: 'Account Number', placeholder: '10-digit account number', keyboard: 'number-pad' },
              { key: 'accountName', label: 'Account Name', placeholder: 'Account holder name' },
              { key: 'amount', label: `Amount (Available: ${formatCurrency(available)})`, placeholder: '0.00', keyboard: 'decimal-pad' },
            ].map(({ key, label, placeholder, keyboard }) => (
              <View key={key}>
                <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">{label}</Text>
                <TextInput
                  value={(withdrawForm as any)[key]}
                  onChangeText={v => setWithdrawForm(prev => ({ ...prev, [key]: v }))}
                  placeholder={placeholder}
                  keyboardType={(keyboard as any) ?? 'default'}
                  className="border border-[#E5E5E5] px-3 py-2.5 text-sm text-[#0A0A0A]"
                />
              </View>
            ))}
            <View className="flex-row gap-2">
              <Button onPress={handleWithdraw} loading={saving} className="flex-1">Submit</Button>
              <TouchableOpacity
                onPress={() => setShowWithdraw(false)}
                className="flex-1 border border-[#E5E5E5] py-3.5 items-center"
              >
                <Text className="text-[11px] font-bold uppercase tracking-widest text-[#737373]">Cancel</Text>
              </TouchableOpacity>
            </View>
          </Card>
        )}

        {/* Referrals list */}
        {referrals.length > 0 && (
          <>
            <SectionHeader title="Referrals" />
            <Card>
              {referrals.map((ref, i) => (
                <View key={ref.id} className={`flex-row items-center px-4 py-3 ${i < referrals.length - 1 ? 'border-b border-[#F0F0F0]' : ''}`}>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-[#0A0A0A]">{(ref as any).referredEmail ?? 'Vendor'}</Text>
                    <Text className="text-[11px] text-[#737373]">{formatDate(ref.createdAt as any)}</Text>
                  </View>
                  <Text className="text-sm font-bold text-green-700">{formatCurrency((ref as any).commission ?? 0)}</Text>
                </View>
              ))}
            </Card>
          </>
        )}

        {/* Withdrawal history */}
        {withdrawals.length > 0 && (
          <>
            <SectionHeader title="Withdrawal History" />
            <Card>
              {withdrawals.map((wd, i) => (
                <View key={wd.id} className={`flex-row items-center px-4 py-3 ${i < withdrawals.length - 1 ? 'border-b border-[#F0F0F0]' : ''}`}>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(wd.amount)}</Text>
                    <Text className="text-[11px] text-[#737373]">{formatDate(wd.createdAt as any)}</Text>
                  </View>
                  <Badge variant={wd.status === 'paid' ? 'success' : wd.status === 'rejected' ? 'error' : 'warning'}>
                    {wd.status}
                  </Badge>
                </View>
              ))}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
