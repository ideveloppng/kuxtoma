import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Share, Clipboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { getInfluencer, getInfluencerCommissionsByInfluencer } from '../../../lib/firestore';
import { formatCurrency, formatDate } from '@kuxtoma/core';
import type { Influencer, InfluencerCommission } from '@kuxtoma/core';
import { Screen, Card, Badge, SectionHeader } from '../../../components/ui';
import Toast from 'react-native-toast-message';

const TIERS = [
  { name: 'Bronze', min: 0, color: 'text-amber-700', bg: 'bg-amber-100' },
  { name: 'Silver', min: 5, color: 'text-gray-500', bg: 'bg-gray-100' },
  { name: 'Gold', min: 15, color: 'text-yellow-600', bg: 'bg-yellow-100' },
  { name: 'Platinum', min: 30, color: 'text-purple-700', bg: 'bg-purple-100' },
];

function getTier(totalVendors: number) {
  return [...TIERS].reverse().find(t => totalVendors >= t.min) ?? TIERS[0];
}

export default function PartnerDashboardScreen() {
  const { user } = useAuth();
  const [influencer, setInfluencer] = useState<Influencer | null>(null);
  const [commissions, setCommissions] = useState<InfluencerCommission[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    if (!user) return;
    const [inf, comms] = await Promise.all([
      getInfluencer(user.uid),
      getInfluencerCommissionsByInfluencer(user.uid),
    ]);
    setInfluencer(inf as Influencer);
    setCommissions(comms as InfluencerCommission[]);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  const totalEarned = commissions.reduce((s, c) => s + c.commissionAmount, 0);
  const pendingAmount = commissions.filter(c => c.status === 'pending').reduce((s, c) => s + c.commissionAmount, 0);
  const confirmedAmount = commissions.filter(c => c.status === 'confirmed').reduce((s, c) => s + c.commissionAmount, 0);
  const vendorCount = [...new Set(commissions.map(c => c.vendorId))].length;
  const tier = getTier(vendorCount);
  const recent = commissions.slice(0, 5);
  const referralLink = influencer?.referralCode ? `https://kuxtoma.com/register?iref=${influencer.referralCode}` : '';

  async function handleShare() {
    if (!referralLink) return;
    await Share.share({ message: `Start selling online with Kuxtoma! Use my link: ${referralLink}` });
  }

  function handleCopy() {
    if (!referralLink) return;
    Clipboard.setString(referralLink);
    Toast.show({ type: 'success', text1: 'Link copied!' });
  }

  if (loading) return null;

  return (
    <Screen onRefresh={load} refreshing={refreshing}>
      {/* Tier badge */}
      {influencer && (
        <View className="mb-4">
          <Text className="text-2xl font-bold tracking-tight text-[#0A0A0A]">{influencer.name}</Text>
          <View className={`mt-1 self-start px-3 py-1 ${tier.bg}`}>
            <Text className={`text-[10px] font-bold uppercase tracking-widest ${tier.color}`}>
              {tier.name} Partner · {vendorCount} vendor{vendorCount !== 1 ? 's' : ''}
            </Text>
          </View>
        </View>
      )}

      {/* KPIs */}
      <View className="flex-row gap-3 mb-3">
        <Card className="flex-1 p-4">
          <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Total Earned</Text>
          <Text className="text-lg font-bold text-[#0A0A0A] mt-1">{formatCurrency(totalEarned)}</Text>
        </Card>
        <Card className="flex-1 p-4">
          <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Pending</Text>
          <Text className="text-lg font-bold text-amber-600 mt-1">{formatCurrency(pendingAmount)}</Text>
        </Card>
      </View>
      <Card className="p-4 mb-4">
        <Text className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Confirmed & Available</Text>
        <Text className="text-lg font-bold text-green-700 mt-1">{formatCurrency(confirmedAmount)}</Text>
      </Card>

      {/* Referral link */}
      {referralLink && (
        <Card className="p-4 mb-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Referral Link</Text>
          <View className="bg-[#F5F5F5] px-3 py-2 mb-3">
            <Text className="text-sm font-mono text-[#0A0A0A]" numberOfLines={1}>{referralLink}</Text>
          </View>
          <View className="flex-row gap-2">
            <TouchableOpacity onPress={handleCopy} className="flex-1 border border-[#E5E5E5] py-3 items-center flex-row justify-center gap-2">
              <Ionicons name="copy-outline" size={14} color="#737373" />
              <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Copy</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleShare} className="flex-1 bg-[#0A0A0A] py-3 items-center flex-row justify-center gap-2">
              <Ionicons name="share-outline" size={14} color="#fff" />
              <Text className="text-[10px] font-bold uppercase tracking-widest text-white">Share</Text>
            </TouchableOpacity>
          </View>
        </Card>
      )}

      {/* Recent commissions */}
      {recent.length > 0 && (
        <>
          <SectionHeader title="Recent Commissions" />
          <Card>
            {recent.map((c, i) => (
              <View key={c.id} className={`flex-row items-center px-4 py-3 ${i < recent.length - 1 ? 'border-b border-[#F0F0F0]' : ''}`}>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-[#0A0A0A]">{c.storeName}</Text>
                  <Text className="text-[11px] text-[#737373] mt-0.5">{formatDate(c.createdAt as any)}</Text>
                </View>
                <View className="items-end gap-1">
                  <Text className="text-sm font-bold text-green-700">{formatCurrency(c.commissionAmount)}</Text>
                  <Badge variant={c.status === 'paid' ? 'success' : c.status === 'confirmed' ? 'info' : c.status === 'voided' ? 'error' : 'warning'}>
                    {c.status}
                  </Badge>
                </View>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
