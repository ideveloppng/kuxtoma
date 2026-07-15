import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getPlatformPlans, getVendorSubscriptionRequests } from '../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import { Card, Spinner, Badge, SectionHeader } from '../../components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';

const PLAN_FEATURES: Record<string, string[]> = {
  starter: ['Up to 20 products', 'Basic storefront', 'Order management', 'Kuxtoma subdomain'],
  growth: ['Unlimited products', 'Custom subdomain', 'Discount codes', 'Analytics', 'Priority support'],
  premium: ['Everything in Growth', 'Custom domain', 'Promotions & banners', 'Section customisation'],
  enterprise: ['Everything in Premium', 'Dedicated support', 'Custom integrations'],
};

export default function PlanScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      if (!user) return;
      const [s, pl, reqs] = await Promise.all([
        getStoreByVendorId(user.uid),
        getPlatformPlans(),
        getVendorSubscriptionRequests(user.uid),
      ]);
      setStore(s);
      setPlans(pl);
      setRequests(reqs);
      setLoading(false);
    }
    init();
  }, [user]);

  if (loading) return <Spinner />;

  const currentPlan = store?.plan ?? 'starter';

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-[#F5F5F5]">
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        {/* Current plan */}
        <Card className="p-4">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Current Plan</Text>
          <View className="flex-row items-center justify-between">
            <Text className="text-2xl font-bold tracking-tight text-[#0A0A0A] capitalize">{currentPlan}</Text>
            <Badge variant="success">Active</Badge>
          </View>
          {PLAN_FEATURES[currentPlan]?.map(f => (
            <View key={f} className="flex-row items-center gap-2 mt-1.5">
              <Ionicons name="checkmark-circle" size={14} color="#22C55E" />
              <Text className="text-sm text-[#737373]">{f}</Text>
            </View>
          ))}
        </Card>

        {/* Available plans */}
        {plans.filter((p: any) => p.id !== currentPlan).map((plan: any) => (
          <Card key={plan.id} className="overflow-hidden">
            <View className="p-4">
              <View className="flex-row items-center justify-between mb-1">
                <Text className="text-lg font-bold text-[#0A0A0A] capitalize">{plan.id}</Text>
                <View>
                  {plan.monthlyPrice && (
                    <Text className="text-sm font-bold text-[#0A0A0A]">
                      {formatCurrency(plan.monthlyPrice)}<Text className="text-[11px] font-normal text-[#737373]">/mo</Text>
                    </Text>
                  )}
                </View>
              </View>
              {(PLAN_FEATURES[plan.id] ?? []).map((f: string) => (
                <View key={f} className="flex-row items-center gap-2 mt-1.5">
                  <Ionicons name="checkmark-circle" size={14} color="#22C55E" />
                  <Text className="text-sm text-[#737373]">{f}</Text>
                </View>
              ))}
            </View>
            <TouchableOpacity
              onPress={() => router.push(`/(vendor)/plan-upgrade/${plan.id}`)}
              className="bg-[#0A0A0A] py-3.5 items-center"
            >
              <Text className="text-[11px] font-bold uppercase tracking-widest text-white">
                Upgrade to {plan.id.charAt(0).toUpperCase() + plan.id.slice(1)}
              </Text>
            </TouchableOpacity>
          </Card>
        ))}

        {/* Pending requests */}
        {requests.length > 0 && (
          <>
            <SectionHeader title="Upgrade History" />
            <Card>
              {requests.map((r: any, i: number) => (
                <View key={r.id} className={`flex-row items-center px-4 py-3 ${i < requests.length - 1 ? 'border-b border-[#F0F0F0]' : ''}`}>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-[#0A0A0A] capitalize">{r.planId}</Text>
                    <Text className="text-[11px] text-[#737373]">{r.billingPeriod}</Text>
                  </View>
                  <Badge variant={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'error' : 'warning'}>
                    {r.status}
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
