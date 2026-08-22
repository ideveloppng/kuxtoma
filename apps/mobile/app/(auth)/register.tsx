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

const BASE_URL = process.env.EXPO_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';
const P = '#6B6CF4';
const SH = Dimensions.get('window').height;

function passwordStrength(pwd: string): { level: number; label: string; color: string } {
  if (!pwd) return { level: 0, label: '', color: '#E5E5E5' };
  if (pwd.length < 4) return { level: 1, label: 'Weak', color: '#EF4444' };
  if (pwd.length < 6) return { level: 2, label: 'Fair', color: '#F59E0B' };
  if (pwd.length < 8) return { level: 3, label: 'Good', color: '#3B82F6' };
  return { level: 4, label: 'Strong', color: '#10B981' };
}

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const strength = passwordStrength(password);

  async function handleRegister() {
    if (!name.trim() || !email.trim() || !phone.trim() || !password) {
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
      // Navigate immediately; email sends in background — same as web register
      fetch(`${BASE_URL}/api/send-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: user.uid, email: email.trim().toLowerCase(), displayName: name.trim(), role: 'vendor' }),
      })
        .then(r => { if (!r.ok) Toast.show({ type: 'error', text1: 'Could not send verification email — use Resend below' }); })
        .catch(() => Toast.show({ type: 'error', text1: 'Could not send verification email — use Resend below' }));
      router.push({
        pathname: '/(auth)/verify',
        params: { uid: user.uid, email: email.trim().toLowerCase(), name: name.trim(), phone: phone.trim() },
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
    <View style={{ flex: 1, backgroundColor: '#0D0D0D' }}>
      {/* Dark top — back button + logo, fixed height */}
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
              contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 28, paddingBottom: 36 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={{ fontSize: 26, fontWeight: '800', color: '#0D0D0D', letterSpacing: -0.5, marginBottom: 4 }}>
                Create Account
              </Text>
              <Text style={{ fontSize: 14, color: '#8E8E93', marginBottom: 24 }}>
                Start selling on Kuxtoma today.
              </Text>

              <GoogleSignInButton role="vendor" />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 20 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: '#E5E5E5' }} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#AAAAAA', textTransform: 'uppercase', letterSpacing: 0.5 }}>or</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: '#E5E5E5' }} />
              </View>

              {/* Full Name */}
              <Text style={LBL}>Full Name</Text>
              <View style={ROW}>
                <Ionicons name="person-outline" size={17} color="#AAAAAA" />
                <TextInput
                  style={FINP}
                  placeholder="Your full name"
                  placeholderTextColor="#C0C0C0"
                  value={name}
                  onChangeText={setName}
                  autoComplete="name"
                />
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

              {/* Phone Number */}
              <Text style={LBL}>Phone Number</Text>
              <View style={ROW}>
                <Ionicons name="call-outline" size={17} color="#AAAAAA" />
                <TextInput
                  style={FINP}
                  placeholder="+234 000 000 0000"
                  placeholderTextColor="#C0C0C0"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                />
              </View>

              {/* Password */}
              <Text style={LBL}>Password</Text>
              <View style={[ROW, { marginBottom: password.length > 0 ? 8 : 14 }]}>
                <Ionicons name="lock-closed-outline" size={17} color="#AAAAAA" />
                <TextInput
                  style={FINP}
                  placeholder="At least 6 characters"
                  placeholderTextColor="#C0C0C0"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="new-password"
                />
                <TouchableOpacity onPress={() => setShowPassword(v => !v)}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color="#AAAAAA" />
                </TouchableOpacity>
              </View>

              {password.length > 0 && (
                <View style={{ marginBottom: 20 }}>
                  <View style={{ flexDirection: 'row', gap: 5, marginBottom: 4 }}>
                    {[1, 2, 3, 4].map(lvl => (
                      <View
                        key={lvl}
                        style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: strength.level >= lvl ? strength.color : '#E5E5E5' }}
                      />
                    ))}
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: strength.color }}>{strength.label}</Text>
                </View>
              )}

              <TouchableOpacity
                onPress={handleRegister}
                disabled={loading}
                style={{ backgroundColor: '#0D0D0D', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 16 }}
              >
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Create Account</Text>}
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
                <Text style={{ fontSize: 14, color: '#8E8E93' }}>Already have an account?</Text>
                <Link href="/(auth)/login" asChild>
                  <TouchableOpacity>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: P }}> Sign In</Text>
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
