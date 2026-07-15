import { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView,
  Platform, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { setUser } from '../../lib/firestore';
import { useAuth } from '../../context/AuthContext';
import Toast from 'react-native-toast-message';

const BASE_URL = process.env.EXPO_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

export default function VerifyScreen() {
  const { uid, email, name } = useLocalSearchParams<{ uid: string; email: string; name: string }>();
  const { refreshProfile } = useAuth();
  const router = useRouter();
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const inputRefs = useRef<(TextInput | null)[]>([]);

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
    if (fullCode.length !== 6) {
      Toast.show({ type: 'error', text1: 'Enter the 6-digit code' });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: fullCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Invalid code');

      await setUser(uid, {
        uid,
        email,
        displayName: name,
        role: 'vendor',
        emailVerified: true,
      }, 'vendor');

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
    setResending(true);
    try {
      await fetch(`${BASE_URL}/api/send-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name }),
      });
      Toast.show({ type: 'success', text1: 'Code resent to ' + email });
      setCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch {
      Toast.show({ type: 'error', text1: 'Could not resend code' });
    } finally {
      setResending(false);
    }
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-white"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View className="flex-1 px-6 pt-20">
        <Text className="text-2xl font-bold tracking-tight text-[#0A0A0A] mb-2">Verify your email</Text>
        <Text className="text-sm text-[#737373] mb-8">
          We sent a 6-digit code to{' '}
          <Text className="font-bold text-[#0A0A0A]">{email}</Text>
        </Text>

        <View className="flex-row justify-between mb-8">
          {code.map((digit, i) => (
            <TextInput
              key={i}
              ref={el => { inputRefs.current[i] = el; }}
              className="border border-[#E5E5E5] w-12 h-14 text-center text-xl font-bold text-[#0A0A0A]"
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
          className="bg-[#0A0A0A] py-4 items-center mb-4"
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text className="text-[11px] font-bold uppercase tracking-widest text-white">Verify Email</Text>
          }
        </TouchableOpacity>

        <TouchableOpacity onPress={handleResend} disabled={resending} className="items-center py-2">
          {resending
            ? <ActivityIndicator color="#737373" />
            : <Text className="text-sm text-[#737373]">Didn&apos;t receive it? <Text className="font-bold text-[#0A0A0A]">Resend code</Text></Text>
          }
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
