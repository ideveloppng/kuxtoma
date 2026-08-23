import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Share, Clipboard, RefreshControl, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import {
  ensureReferralCode, getReferralsByVendor,
  createReferralWithdrawal, getReferralWithdrawalsByVendor,
} from '../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import type { Referral, ReferralWithdrawal } from '@kuxtoma/core';
import { Spinner } from '../../components/ui';
import Toast from 'react-native-toast-message';

const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  pending:  { label: 'Pending',  color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  paid:     { label: 'Paid',     color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  rejected: { label: 'Rejected', color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
};

function formatShortDate(ts: any): string {
  if (!ts) return '—';
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const EMPTY_FORM = { bankName: '', accountNumber: '', accountName: '', amount: '' };

export default function ReferralsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [referralCode, setReferralCode] = useState('');
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [withdrawals, setWithdrawals] = useState<ReferralWithdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [sharing, setSharing] = useState(false);

  async function load() {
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
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  const totalEarned = referrals.reduce((s, r) => s + ((r as any).commission ?? 0), 0);
  const pendingWd   = withdrawals.filter(w => w.status === 'pending').reduce((s, w) => s + w.amount, 0);
  const available   = Math.max(0, totalEarned - pendingWd);
  const referralLink = `https://kuxtoma.com/register?ref=${referralCode}`;

  async function handleShare() {
    if (sharing) return;
    setSharing(true);
    try {
      await Share.share({ message: `Join Kuxtoma and build your own online store! ${referralLink}` });
    } catch { /* ignored */ } finally {
      setSharing(false);
    }
  }

  function handleCopy() {
    Clipboard.setString(referralLink);
    Toast.show({ type: 'success', text1: 'Referral link copied!' });
  }

  async function handleWithdraw() {
    if (!form.bankName || !form.accountNumber || !form.accountName || !form.amount) {
      Toast.show({ type: 'error', text1: 'All fields are required' });
      return;
    }
    const amount = parseFloat(form.amount);
    if (isNaN(amount) || amount <= 0) {
      Toast.show({ type: 'error', text1: 'Enter a valid amount' });
      return;
    }
    if (amount > available) {
      Toast.show({ type: 'error', text1: 'Amount exceeds available balance' });
      return;
    }
    setSaving(true);
    try {
      await createReferralWithdrawal({
        vendorId: user!.uid, amount,
        bankName: form.bankName, accountNumber: form.accountNumber, accountName: form.accountName,
      } as any);
      Toast.show({ type: 'success', text1: 'Withdrawal request submitted!' });
      setShowWithdraw(false);
      setForm(EMPTY_FORM);
      setWithdrawals(prev => [{
        id: Date.now().toString(), vendorId: user!.uid, amount, status: 'pending',
        createdAt: null as any, bankName: form.bankName, accountNumber: form.accountNumber, accountName: form.accountName,
      }, ...prev]);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to submit withdrawal' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#fff" />}
      >
        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>

            {/* Back row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Referrals</Text>
            </View>

            {/* Stat chips */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[
                { label: 'Total Earned', value: formatCurrency(totalEarned), icon: 'cash-outline' as const },
                { label: 'Available',    value: formatCurrency(available),   icon: 'wallet-outline' as const },
                { label: 'Referrals',    value: String(referrals.length),    icon: 'people-outline' as const },
              ].map(chip => (
                <View key={chip.label} style={{ flex: 1, backgroundColor: '#1C1C1E', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 6, alignItems: 'center' }}>
                  <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: '#2C2C2E', alignItems: 'center', justifyContent: 'center', marginBottom: 7 }}>
                    <Ionicons name={chip.icon} size={15} color="#fff" />
                  </View>
                  <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700', textAlign: 'center' }}>{chip.value}</Text>
                  <Text style={{ color: '#8E8E93', fontSize: 9, marginTop: 2, textAlign: 'center' }}>{chip.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 20,
        }}>

          {/* Referral link card */}
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
              Your Referral Link
            </Text>
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
              <View style={{ backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 }}>
                <Text style={{ fontFamily: 'monospace', fontSize: 12, color: '#0D0D0D' }} numberOfLines={2}>
                  {referralLink}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  onPress={handleCopy}
                  style={{
                    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
                    backgroundColor: '#F2F2F7', borderRadius: 12, paddingVertical: 13,
                  }}
                >
                  <Ionicons name="copy-outline" size={16} color="#0D0D0D" />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0D0D0D' }}>Copy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleShare}
                  disabled={sharing}
                  style={{
                    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
                    backgroundColor: '#6B6CF4', borderRadius: 12, paddingVertical: 13, opacity: sharing ? 0.5 : 1,
                  }}
                >
                  <Ionicons name="share-outline" size={16} color="#fff" />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#fff' }}>Share</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Withdraw / form */}
          {available > 0 && !showWithdraw && (
            <TouchableOpacity
              onPress={() => setShowWithdraw(true)}
              style={{
                backgroundColor: '#6B6CF4', borderRadius: 16, paddingVertical: 16,
                alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8,
              }}
            >
              <Ionicons name="arrow-down-circle-outline" size={18} color="#fff" />
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>
                Request Withdrawal · {formatCurrency(available)}
              </Text>
            </TouchableOpacity>
          )}

          {showWithdraw && (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Withdrawal Request
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14 }}>
                {[
                  { key: 'bankName',      label: 'Bank Name',        placeholder: 'e.g. Zenith Bank',           kbd: 'default' },
                  { key: 'accountNumber', label: 'Account Number',   placeholder: '10-digit account number',    kbd: 'number-pad' },
                  { key: 'accountName',   label: 'Account Name',     placeholder: 'Account holder name',        kbd: 'default' },
                  { key: 'amount',        label: `Amount (max ${formatCurrency(available)})`, placeholder: '0.00', kbd: 'decimal-pad' },
                ].map(f => (
                  <View key={f.key}>
                    <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>{f.label}</Text>
                    <TextInput
                      value={(form as any)[f.key]}
                      onChangeText={v => setForm(prev => ({ ...prev, [f.key]: v }))}
                      placeholder={f.placeholder}
                      placeholderTextColor="#C7C7CC"
                      keyboardType={f.kbd as any}
                      style={{
                        backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14,
                        paddingVertical: 13, fontSize: 14, color: '#0D0D0D',
                      }}
                    />
                  </View>
                ))}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                  <TouchableOpacity
                    onPress={() => { setShowWithdraw(false); setForm(EMPTY_FORM); }}
                    style={{ flex: 1, backgroundColor: '#F2F2F7', borderRadius: 12, paddingVertical: 14, alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#8E8E93' }}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleWithdraw}
                    disabled={saving}
                    style={{ flex: 1, backgroundColor: '#6B6CF4', borderRadius: 12, paddingVertical: 14, alignItems: 'center', opacity: saving ? 0.6 : 1 }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>{saving ? 'Submitting...' : 'Submit'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* Referrals list */}
          {referrals.length > 0 && (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Referred Vendors ({referrals.length})
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                {referrals.map((ref, i) => (
                  <View key={ref.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: i < referrals.length - 1 ? 1 : 0, borderBottomColor: '#F2F2F7' }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Ionicons name="person-outline" size={16} color="#6B6CF4" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '600' }}>{(ref as any).referredEmail ?? 'Vendor'}</Text>
                      <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 1 }}>{formatShortDate(ref.createdAt)}</Text>
                    </View>
                    <Text style={{ color: '#10B981', fontSize: 14, fontWeight: '700' }}>
                      {formatCurrency((ref as any).commission ?? 0)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Withdrawal history */}
          {withdrawals.length > 0 && (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Withdrawal History
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                {withdrawals.map((wd, i) => {
                  const cfg = STATUS_CFG[wd.status] ?? STATUS_CFG.pending;
                  return (
                    <View key={wd.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: i < withdrawals.length - 1 ? 1 : 0, borderBottomColor: '#F2F2F7' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>{formatCurrency(wd.amount)}</Text>
                        <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 1 }}>{wd.bankName} · {formatShortDate(wd.createdAt)}</Text>
                      </View>
                      <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: cfg.bg }}>
                        <Text style={{ color: cfg.color, fontSize: 11, fontWeight: '700' }}>{cfg.label}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {referrals.length === 0 && withdrawals.length === 0 && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                <Ionicons name="share-social-outline" size={24} color="#6B6CF4" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>Start referring!</Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center', lineHeight: 20 }}>
                Share your link and earn a commission for every vendor who signs up.
              </Text>
            </View>
          )}

        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
