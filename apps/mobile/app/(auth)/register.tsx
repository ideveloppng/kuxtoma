import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import Toast from 'react-native-toast-message';

const BASE_URL = process.env.EXPO_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!name.trim() || !email.trim() || !password) {
      Toast.show({ type: 'error', text1: 'All fields are required' });
      return;
    }
    if (password.length < 6) {
      Toast.show({ type: 'error', text1: 'Password must be at least 6 characters' });
      return;
    }
    setLoading(true);
    try {
      const user = await signUp(email.trim().toLowerCase(), password, name.trim());
      // Send 6-digit verification code
      await fetch(`${BASE_URL}/api/send-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), name: name.trim() }),
      });
      router.push({
        pathname: '/(auth)/verify',
        params: { uid: user.uid, email: email.trim().toLowerCase(), name: name.trim() },
      });
    } catch (e: any) {
      const msg = e.code === 'auth/email-already-in-use'
        ? 'An account with this email already exists'
        : 'Registration failed. Please try again.';
      Toast.show({ type: 'error', text1: msg });
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-white"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View className="flex-1 px-6 pt-20 pb-10">
          <Text className="text-3xl font-bold tracking-tight text-[#0A0A0A] mb-1">Kuxtoma</Text>
          <Text className="text-sm text-[#737373] mb-10">Vendor & Partner Portal</Text>

          <Text className="text-2xl font-bold tracking-tight text-[#0A0A0A] mb-2">Create Account</Text>
          <Text className="text-sm text-[#737373] mb-8">Start selling on Kuxtoma today.</Text>

          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1.5">Full Name</Text>
          <TextInput
            className="border border-[#E5E5E5] px-4 py-3.5 text-sm text-[#0A0A0A] mb-4"
            placeholder="Your name"
            placeholderTextColor="#AAAAAA"
            value={name}
            onChangeText={setName}
            autoComplete="name"
          />

          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1.5">Email</Text>
          <TextInput
            className="border border-[#E5E5E5] px-4 py-3.5 text-sm text-[#0A0A0A] mb-4"
            placeholder="you@example.com"
            placeholderTextColor="#AAAAAA"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />

          <Text className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1.5">Password</Text>
          <TextInput
            className="border border-[#E5E5E5] px-4 py-3.5 text-sm text-[#0A0A0A] mb-8"
            placeholder="At least 6 characters"
            placeholderTextColor="#AAAAAA"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
          />

          <TouchableOpacity
            onPress={handleRegister}
            disabled={loading}
            className="bg-[#0A0A0A] py-4 items-center mb-6"
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text className="text-[11px] font-bold uppercase tracking-widest text-white">Create Account</Text>
            }
          </TouchableOpacity>

          <View className="flex-row justify-center">
            <Text className="text-sm text-[#737373]">Already have an account?</Text>
            <Link href="/(auth)/login" asChild>
              <TouchableOpacity>
                <Text className="text-sm font-bold text-[#0A0A0A]"> Sign In</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
