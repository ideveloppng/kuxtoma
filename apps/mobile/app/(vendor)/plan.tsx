import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getPlatformPlans, getVendorSubscriptionRequests } from '../../lib/firestore';
import { formatCurrency } from '@kuxtoma/core';
import { Spinner } from '../../components/ui';

const PLAN_COLOR: Record<string, string> = {
  starter:    '#8E8E93',
  growth:     '#6B6CF4',
  premium:    '#F59E0B',
  enterprise: '#10B981',
};

const PLAN_FEATURES: Record<string, string[]> = {
  starter:    ['Up to 20 products', 'Basic storefront', 'Order management', 'Kuxtoma subdomain'],
  growth:     ['Unlimited products', 'Custom subdomain', 'Discount codes', 'Analytics', 'Priority support'],
  premium:    ['Everything in Growth', 'Custom domain', 'Promotions & banners', 'Section customisation'],
  enterprise: ['Everything in Premium', 'Dedicated support', 'Custom integrations'],
};

const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  pending:  { label: 'Pending',  color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  approved: { label: 'Approved', color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  rejected: { label: 'Rejected', color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
};

function formatShortDate(ts: any): string {
  if (!ts) return '—';
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const PLAN_ORDER = ['starter', 'growth', 'premium', 'enterprise'];

export default function PlanScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [store, setStore] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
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
    setRefreshing(false);
  }

  useEffect(() => { load(); }, [user]);

  if (loading) return <Spinner />;

  const currentPlan  = store?.plan ?? 'starter';
  const currentColor = PLAN_COLOR[currentPlan] ?? '#8E8E93';
  const currentIdx   = PLAN_ORDER.indexOf(currentPlan);
  const upgradePlans = plans
    .filter((p: any) => PLAN_ORDER.indexOf(p.id) > currentIdx)
    .sort((a: any, b: any) => PLAN_ORDER.indexOf(a.id) - PLAN_ORDER.indexOf(b.id));

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#fff" />}
      >
        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Plan & Billing</Text>
              </View>
              <View style={{ paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, backgroundColor: currentColor + '22', borderWidth: 1, borderColor: currentColor + '44' }}>
                <Text style={{ color: currentColor, fontSize: 12, fontWeight: '700' }}>
                  {currentPlan.charAt(0).toUpperCase() + currentPlan.slice(1)}
                </Text>
              </View>
            </View>

            {/* Current plan features */}
            <View style={{ backgroundColor: '#1C1C1E', borderRadius: 18, padding: 16 }}>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 10 }}>
                Your Current Plan
              </Text>
              {(PLAN_FEATURES[currentPlan] ?? []).map(f => (
                <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: currentColor + '22', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="checkmark" size={12} color={currentColor} />
                  </View>
                  <Text style={{ color: '#E5E5E5', fontSize: 13 }}>{f}</Text>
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

          {/* Upgrade plans */}
          {upgradePlans.length > 0 && (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Upgrade Your Plan
              </Text>
              <View style={{ gap: 12 }}>
                {upgradePlans.map((plan: any) => {
                  const color = PLAN_COLOR[plan.id] ?? '#6B6CF4';
                  return (
                    <View key={plan.id} style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                      {/* Plan header */}
                      <View style={{ padding: 16 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: color + '18', alignItems: 'center', justifyContent: 'center' }}>
                              <Ionicons name="rocket-outline" size={18} color={color} />
                            </View>
                            <Text style={{ color: '#0D0D0D', fontSize: 17, fontWeight: '800', textTransform: 'capitalize' }}>{plan.id}</Text>
                          </View>
                          {plan.monthlyPrice && (
                            <View style={{ alignItems: 'flex-end' }}>
                              <Text style={{ color: '#0D0D0D', fontSize: 18, fontWeight: '800' }}>
                                {formatCurrency(plan.monthlyPrice)}
                              </Text>
                              <Text style={{ color: '#8E8E93', fontSize: 11 }}>/month</Text>
                            </View>
                          )}
                        </View>
                        {(PLAN_FEATURES[plan.id] ?? []).map((f: string) => (
                          <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 7 }}>
                            <Ionicons name="checkmark-circle" size={15} color={color} />
                            <Text style={{ color: '#737373', fontSize: 13 }}>{f}</Text>
                          </View>
                        ))}
                      </View>
                      {/* CTA */}
                      <TouchableOpacity
                        onPress={() => router.push(`/(vendor)/plan-upgrade/${plan.id}`)}
                        style={{ backgroundColor: color, paddingVertical: 15, alignItems: 'center' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>
                          Upgrade to {plan.id.charAt(0).toUpperCase() + plan.id.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {upgradePlans.length === 0 && (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 28, alignItems: 'center' }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                <Ionicons name="checkmark-circle" size={26} color="#10B981" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>You're on the top plan!</Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center' }}>
                You have access to all Kuxtoma features.
              </Text>
            </View>
          )}

          {/* Billing history */}
          {requests.length > 0 && (
            <View>
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
                Upgrade History
              </Text>
              <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                {requests.map((r: any, i: number) => {
                  const cfg = STATUS_CFG[r.status] ?? STATUS_CFG.pending;
                  return (
                    <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: i < requests.length - 1 ? 1 : 0, borderBottomColor: '#F2F2F7' }}>
                      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: (PLAN_COLOR[r.planId] ?? '#6B6CF4') + '18', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                        <Ionicons name="card-outline" size={16} color={PLAN_COLOR[r.planId] ?? '#6B6CF4'} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#0D0D0D', fontSize: 13, fontWeight: '700', textTransform: 'capitalize' }}>{r.planId}</Text>
                        <Text style={{ color: '#8E8E93', fontSize: 11, marginTop: 1 }}>
                          {r.billingPeriod} · {formatShortDate(r.createdAt)}
                        </Text>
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

        </View>
      </ScrollView>
    </View>
  );
}
