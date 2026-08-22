import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator, Dimensions, Image,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import GoogleSignInButton from '../../components/GoogleSignInButton';
import Toast from 'react-native-toast-message';

const P = '#6B6CF4';
const SH = Dimensions.get('window').height;

export default function LoginScreen() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <View style={{ flex: 1, backgroundColor: '#0D0D0D' }}>
      {/* Dark top — logo centered, fixed height so card stays compact */}
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#0D0D0D' }}>
        <View style={{ height: SH * 0.24, justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => router.replace('/onboarding')}
            style={{ position: 'absolute', top: 0, left: 20 }}
          >
            <Ionicons name="chevron-back" size={26} color="#fff" />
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
            <ScrollView
              contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 28, paddingBottom: 12 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={{ fontSize: 26, fontWeight: '800', color: '#0D0D0D', letterSpacing: -0.5, marginBottom: 4 }}>
                Welcome back
              </Text>
              <Text style={{ fontSize: 14, color: '#8E8E93', marginBottom: 24 }}>
                Sign in to your account
              </Text>

              <GoogleSignInButton role="vendor" />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 20 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: '#E5E5E5' }} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#AAAAAA', textTransform: 'uppercase', letterSpacing: 0.5 }}>or</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: '#E5E5E5' }} />
              </View>

              {/* Email */}
              <Text style={LBL}>Email</Text>
              <View style={ROW}>
                <Ionicons name="mail-outline" size={17} color="#AAAAAA" />
                <TextInput
                  style={FINP}
                  placeholder="you@example.com"
                  placeholderTextColor="#C0C0C0"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                />
              </View>

              {/* Password */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={LBL}>Password</Text>
                <Link href="/(auth)/forgot-password" asChild>
                  <TouchableOpacity>
                    <Text style={{ fontSize: 12, color: P, fontWeight: '600' }}>Forgot password?</Text>
                  </TouchableOpacity>
                </Link>
              </View>
              <View style={[ROW, { marginBottom: 24 }]}>
                <Ionicons name="lock-closed-outline" size={17} color="#AAAAAA" />
                <TextInput
                  style={FINP}
                  placeholder="Your password"
                  placeholderTextColor="#C0C0C0"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                />
                <TouchableOpacity onPress={() => setShowPassword(v => !v)}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color="#AAAAAA" />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={handleLogin}
                disabled={loading}
                style={{ backgroundColor: '#0D0D0D', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 16 }}
              >
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Sign In</Text>}
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
                <Text style={{ fontSize: 14, color: '#8E8E93' }}>Don't have an account?</Text>
                <Link href="/(auth)/register" asChild>
                  <TouchableOpacity>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: P }}> Register</Text>
                  </TouchableOpacity>
                </Link>
              </View>
            </ScrollView>
          </SafeAreaView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const LBL: any = {
  fontSize: 10, fontWeight: '700', color: '#737373',
  letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6,
};
const ROW: any = {
  flexDirection: 'row', alignItems: 'center', gap: 10,
  borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 12,
  backgroundColor: '#FAFAFA', paddingHorizontal: 14, marginBottom: 14,
};
const FINP: any = { flex: 1, paddingVertical: 14, fontSize: 14, color: '#0D0D0D' };
