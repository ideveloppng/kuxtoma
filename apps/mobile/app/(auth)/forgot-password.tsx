import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import Toast from 'react-native-toast-message';

export default function ForgotPasswordScreen() {
  const { sendPasswordReset } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleReset() {
    if (!email.trim()) {
      Toast.show({ type: 'error', text1: 'Enter your email address' });
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(email.trim().toLowerCase());
      setSent(true);
    } catch {
      Toast.show({ type: 'error', text1: 'Could not send reset email' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-white"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View className="flex-1 px-6 pt-20">
        <TouchableOpacity onPress={() => router.back()} className="mb-8">
          <Text className="text-sm text-[#737373]">← Back</Text>
        </TouchableOpacity>

        <Text className="text-2xl font-bold tracking-tight text-[#0A0A0A] mb-2">Reset Password</Text>

        {sent ? (
          <View>
            <Text className="text-sm text-[#737373] mb-6">
              We sent a password reset link to <Text className="font-bold text-[#0A0A0A]">{email}</Text>. Check your inbox.
            </Text>
            <TouchableOpacity onPress={() => router.replace('/(auth)/login')} className="bg-[#0A0A0A] py-4 items-center">
              <Text className="text-[11px] font-bold uppercase tracking-widest text-white">Back to Sign In</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View>
            <Text className="text-sm text-[#737373] mb-8">
              Enter your email and we&apos;ll send you a link to reset your password.
            </Text>
            <Text className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1.5">Email</Text>
            <TextInput
              className="border border-[#E5E5E5] px-4 py-3.5 text-sm text-[#0A0A0A] mb-8"
              placeholder="you@example.com"
              placeholderTextColor="#AAAAAA"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TouchableOpacity
              onPress={handleReset}
              disabled={loading}
              className="bg-[#0A0A0A] py-4 items-center"
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text className="text-[11px] font-bold uppercase tracking-widest text-white">Send Reset Link</Text>
              }
            </TouchableOpacity>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
