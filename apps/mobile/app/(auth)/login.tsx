import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import Toast from 'react-native-toast-message';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password) {
      Toast.show({ type: 'error', text1: 'Enter your email and password' });
      return;
    }
    setLoading(true);
    try {
      await signIn(email.trim().toLowerCase(), password);
    } catch (e: any) {
      const msg = e.code === 'auth/invalid-credential'
        ? 'Incorrect email or password'
        : 'Login failed. Please try again.';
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
        <View className="flex-1 px-6 pt-20 pb-10 justify-between">
          <View>
            <Text className="text-3xl font-bold tracking-tight text-[#0A0A0A] mb-1">Kuxtoma</Text>
            <Text className="text-sm text-[#737373] mb-10">Vendor & Partner Portal</Text>

            <Text className="text-2xl font-bold tracking-tight text-[#0A0A0A] mb-8">Sign In</Text>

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
              className="border border-[#E5E5E5] px-4 py-3.5 text-sm text-[#0A0A0A] mb-2"
              placeholder="Your password"
              placeholderTextColor="#AAAAAA"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
            />

            <Link href="/(auth)/forgot-password" asChild>
              <TouchableOpacity className="mb-8">
                <Text className="text-[11px] text-[#737373]">Forgot password?</Text>
              </TouchableOpacity>
            </Link>

            <TouchableOpacity
              onPress={handleLogin}
              disabled={loading}
              className="bg-[#0A0A0A] py-4 items-center"
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text className="text-[11px] font-bold uppercase tracking-widest text-white">Sign In</Text>
              }
            </TouchableOpacity>
          </View>

          <View className="flex-row justify-center gap-1 mt-8">
            <Text className="text-sm text-[#737373]">Don&apos;t have an account?</Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity>
                <Text className="text-sm font-bold text-[#0A0A0A]"> Register</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
