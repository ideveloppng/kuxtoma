import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { getStoreByVendorId, getReturnRequestsForStore, updateReturnRequest } from '../../lib/firestore';
import type { ReturnRequest } from '@kuxtoma/core';
import { Spinner } from '../../components/ui';
import Toast from 'react-native-toast-message';

type Filter = 'open' | 'resolved';

function fmtDate(ts: any): string {
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function ReturnsScreen() {
  const { user } = useAuth();
  const router   = useRouter();
  const [storeId, setStoreId]   = useState('');
  const [returns, setReturns]   = useState<ReturnRequest[]>([]);
  const [filter, setFilter]     = useState<Filter>('open');
  const [loading, setLoading]   = useState(true);
  const [resolvingId, setResolvingId] = useState('');

  useEffect(() => {
    async function init() {
      if (!user) return;
      const s = await getStoreByVendorId(user.uid);
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setReturns(await getReturnRequestsForStore(s.id));
      setLoading(false);
    }
    init();
  }, [user]);

  async function handleResolve(ret: ReturnRequest) {
    if (resolvingId) return;
    setResolvingId(ret.id);
    try {
      await updateReturnRequest(ret.id, { status: 'resolved' });
      setReturns(p => p.map(r => r.id === ret.id ? { ...r, status: 'resolved' } : r));
      Toast.show({ type: 'success', text1: 'Return marked as resolved' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update return' });
    } finally {
      setResolvingId('');
    }
  }

  const openCount     = returns.filter(r => r.status !== 'resolved').length;
  const resolvedCount = returns.filter(r => r.status === 'resolved').length;
  const filtered      = returns.filter(r =>
    filter === 'open' ? r.status !== 'resolved' : r.status === 'resolved'
  );

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>

        {/* Dark header */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Returns</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>
                  {openCount} open · {resolvedCount} resolved
                </Text>
              </View>
            </View>

            {/* Filter pills */}
            <View style={{ flexDirection: 'row', backgroundColor: '#1C1C1E', borderRadius: 14, padding: 4 }}>
              {([['open', openCount], ['resolved', resolvedCount]] as [Filter, number][]).map(([key, count]) => (
                <TouchableOpacity
                  key={key}
                  onPress={() => setFilter(key)}
                  style={{
                    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                    gap: 6, paddingVertical: 9, borderRadius: 10,
                    backgroundColor: filter === key ? '#fff' : 'transparent',
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: filter === key ? '#0D0D0D' : '#555' }}>
                    {key.charAt(0).toUpperCase() + key.slice(1)}
                  </Text>
                  {count > 0 && (
                    <View style={{
                      paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10,
                      backgroundColor: filter === key
                        ? (key === 'open' ? '#F59E0B' : '#10B981')
                        : '#2C2C2E',
                    }}>
                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>{count}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </SafeAreaView>

        {/* Light body */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 12,
        }}>

          {filtered.length === 0 ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 36, alignItems: 'center' }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                <Ionicons name="return-down-back-outline" size={22} color="#8E8E93" />
              </View>
              <Text style={{ color: '#0D0D0D', fontSize: 15, fontWeight: '700', marginBottom: 6 }}>
                No {filter} returns
              </Text>
              <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center' }}>
                Return requests will appear here.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {filtered.map(ret => {
                const isOpen = ret.status !== 'resolved';
                return (
                  <View key={ret.id} style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
                    {/* Status bar */}
                    <View style={{ height: 4, backgroundColor: isOpen ? '#F59E0B' : '#10B981' }} />

                    <View style={{ padding: 16 }}>
                      {/* Header */}
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                          <Text style={{ color: '#0D0D0D', fontSize: 14, fontWeight: '700' }}>{ret.customerName}</Text>
                          <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>{fmtDate(ret.createdAt as any)}</Text>
                        </View>
                        <View style={{
                          paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
                          backgroundColor: isOpen ? 'rgba(245,158,11,0.1)' : 'rgba(16,185,129,0.1)',
                        }}>
                          <Text style={{
                            fontSize: 11, fontWeight: '700',
                            color: isOpen ? '#F59E0B' : '#10B981',
                          }}>
                            {isOpen ? 'Open' : 'Resolved'}
                          </Text>
                        </View>
                      </View>

                      {/* Reason */}
                      <Text style={{ color: '#3C3C43', fontSize: 13, lineHeight: 19, marginBottom: 14 }}>
                        {ret.reason}
                      </Text>

                      {/* Actions */}
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        {ret.customerPhone && (
                          <TouchableOpacity
                            onPress={() => Linking.openURL(`https://wa.me/${ret.customerPhone?.replace(/\D/g, '')}`)}
                            style={{
                              flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                              gap: 7, paddingVertical: 11, borderRadius: 12,
                              backgroundColor: 'rgba(37,211,102,0.1)',
                              borderWidth: 1, borderColor: 'rgba(37,211,102,0.2)',
                            }}
                          >
                            <Ionicons name="logo-whatsapp" size={16} color="#25D366" />
                            <Text style={{ color: '#25D366', fontSize: 13, fontWeight: '700' }}>WhatsApp</Text>
                          </TouchableOpacity>
                        )}
                        {isOpen && (
                          <TouchableOpacity
                            onPress={() => handleResolve(ret)}
                            disabled={resolvingId === ret.id}
                            style={{
                              flex: 1, paddingVertical: 11, borderRadius: 12,
                              backgroundColor: '#0D0D0D', alignItems: 'center',
                              opacity: resolvingId === ret.id ? 0.5 : 1,
                            }}
                          >
                            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{resolvingId === ret.id ? 'Resolving…' : 'Mark Resolved'}</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
