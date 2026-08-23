import { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Dimensions, Image,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { setUser } from '../../lib/firestore';
import { useAuth } from '../../context/AuthContext';
import Toast from 'react-native-toast-message';

const BASE_URL = process.env.EXPO_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';
const P = '#6B6CF4';
const SH = Dimensions.get('window').height;

export default function VerifyScreen() {
  const { uid, email, name, phone } = useLocalSearchParams<{ uid: string; email: string; name: string; phone?: string }>();
  const { refreshProfile, deleteCurrentUser } = useAuth();
  const router = useRouter();
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [goingBack, setGoingBack] = useState(false);
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  function startCountdown() {
    setCountdown(30);
    timerRef.current = setInterval(() => {
      setCountdown(c => { if (c <= 1) { clearInterval(timerRef.current!); return 0; } return c - 1; });
    }, 1000);
  }

  function handleDigit(index: number, value: string) {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...code];
    next[index] = digit;
    setCode(next);
    if (digit && index < 5) inputRefs.current[index + 1]?.focus();
    if (!digit && index > 0) inputRefs.current[index - 1]?.focus();
  }

  async function handleVerify() {
    const fullCode = code.join('');
    if (fullCode.length !== 6) { Toast.show({ type: 'error', text1: 'Enter the 6-digit code' }); return; }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, code: fullCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Invalid code');
      await setUser(uid, { uid, email, displayName: name, role: 'vendor', emailVerified: true, ...(phone ? { phone } : {}) }, 'vendor');
      await refreshProfile();
      Toast.show({ type: 'success', text1: 'Email verified! Welcome to Kuxtoma.' });
      router.replace('/(vendor)/(tabs)/');
    } catch (e: any) {
      Toast.show({ type: 'error', text1: e.message ?? 'Verification failed' });
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (countdown > 0) return;
    setResending(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(`${BASE_URL}/api/send-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, email, displayName: name, role: 'vendor' }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error('send_failed');
      Toast.show({ type: 'success', text1: 'Code resent — check your inbox' });
      setCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
      startCountdown();
    } catch (e: any) {
      clearTimeout(timer);
      if (e.name === 'AbortError') {
        Toast.show({ type: 'info', text1: 'Request timed out — check spam or try again' });
      } else {
        Toast.show({ type: 'error', text1: 'Could not resend code. Try again.' });
      }
    } finally {
      setResending(false);
    }
  }

  async function handleGoBack() {
    if (goingBack) return;
    setGoingBack(true);
    try {
      await deleteCurrentUser();
    } catch {
      // Deletion can fail if the session expired — safe to ignore
    }
    router.back();
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#0D0D0D' }}>
      {/* Dark top — back button + logo, fixed height */}
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#0D0D0D' }}>
        <View style={{ height: SH * 0.24, justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={handleGoBack}
            disabled={goingBack}
            style={{ position: 'absolute', top: 0, left: 20, opacity: goingBack ? 0.5 : 1 }}
          >
            {goingBack
              ? <ActivityIndicator size="small" color="#fff" />
              : <Ionicons name="chevron-back" size={26} color="#fff" />}
          </TouchableOpacity>
          <View style={{ width: 72, height: 72, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 12, padding: 10 }}>
            <Image
              source={require('../../assets/iconwhite.png')}
              style={{ width: 44, height: 44 }}
              resizeMode="contain"
            />
          </View>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>Kuxtoma</Text>
          <Text style={{ color: '#666', fontSize: 12, marginTop: 3 }}>Vendor & Partner Portal</Text>
        </View>
      </SafeAreaView>

      {/* White card */}
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#fff' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={{ flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
          <SafeAreaView edges={['bottom']} style={{ flex: 1 }}>
            <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 8 }}>
              {/* Top content */}
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(107,108,244,0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <Ionicons name="mail-outline" size={26} color={P} />
              </View>
              <Text style={{ fontSize: 26, fontWeight: '800', color: '#0D0D0D', letterSpacing: -0.5, marginBottom: 8 }}>
                Check your email
              </Text>
              <Text style={{ fontSize: 14, color: '#8E8E93', lineHeight: 21, marginBottom: 28 }}>
                We sent a 6-digit code to{' '}
                <Text style={{ color: P, fontWeight: '700' }}>{email}</Text>
              </Text>

              {/* OTP inputs */}
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
                {code.map((digit, i) => (
                  <TextInput
                    key={i}
                    ref={el => { inputRefs.current[i] = el; }}
                    style={{
                      flex: 1, height: 60,
                      borderWidth: 2,
                      borderColor: digit ? '#0D0D0D' : '#E5E5E5',
                      borderRadius: 14,
                      textAlign: 'center',
                      fontSize: 24, fontWeight: '700', color: '#0D0D0D',
                      backgroundColor: digit ? '#F5F5F5' : '#FAFAFA',
                    }}
                    value={digit}
                    onChangeText={v => handleDigit(i, v)}
                    keyboardType="number-pad"
                    maxLength={1}
                    selectTextOnFocus
                  />
                ))}
              </View>

              <TouchableOpacity
                onPress={handleVerify}
                disabled={loading}
                style={{ backgroundColor: '#0D0D0D', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 16 }}
              >
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Verify Email</Text>}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleResend}
                disabled={resending || countdown > 0}
                style={{ alignItems: 'center', paddingVertical: 8 }}
              >
                {resending ? (
                  <ActivityIndicator color="#737373" />
                ) : countdown > 0 ? (
                  <Text style={{ fontSize: 13, color: '#8E8E93' }}>
                    Resend in <Text style={{ fontWeight: '700', color: '#0D0D0D' }}>{countdown}s</Text>
                  </Text>
                ) : (
                  <Text style={{ fontSize: 13, color: '#8E8E93' }}>
                    Didn't receive it? <Text style={{ fontWeight: '700', color: P }}>Resend code</Text>
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity onPress={handleGoBack} disabled={goingBack} style={{ alignItems: 'center', paddingVertical: 6, opacity: goingBack ? 0.5 : 1 }}>
                <Text style={{ fontSize: 12, color: '#8E8E93' }}>
                  Wrong email address?{' '}
                  <Text style={{ fontWeight: '700', color: '#0D0D0D' }}>{goingBack ? 'Going back…' : 'Go back and correct it'}</Text>
                </Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
