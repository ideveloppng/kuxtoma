import { useState } from 'react';
import {
  View, Text, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Dimensions, Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import Toast from 'react-native-toast-message';
import { TextInput } from 'react-native';

const P = '#6B6CF4';
const SH = Dimensions.get('window').height;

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
    <View style={{ flex: 1, backgroundColor: '#0D0D0D' }}>
      {/* Dark top — back button + logo, fixed height */}
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#0D0D0D' }}>
        <View style={{ height: SH * 0.24, justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => router.back()}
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
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
          <SafeAreaView edges={['bottom']} style={{ flex: 1 }}>
            <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 8 }}>

              {sent ? (
                /* Sent state */
                <>
                  <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(16,185,129,0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                    <Ionicons name="checkmark-circle" size={32} color="#10B981" />
                  </View>
                  <Text style={{ fontSize: 26, fontWeight: '800', color: '#0D0D0D', letterSpacing: -0.5, marginBottom: 8 }}>Email Sent!</Text>
                  <Text style={{ fontSize: 14, color: '#8E8E93', lineHeight: 21, marginBottom: 28 }}>
                    We sent a reset link to{' '}
                    <Text style={{ color: '#0D0D0D', fontWeight: '600' }}>{email}</Text>
                    . Check your inbox.
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.replace('/(auth)/login')}
                    style={{ backgroundColor: '#0D0D0D', borderRadius: 14, paddingVertical: 16, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Back to Sign In</Text>
                  </TouchableOpacity>
                </>
              ) : (
                /* Input state */
                <>
                  <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(13,13,13,0.06)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                    <Ionicons name="lock-closed-outline" size={26} color="#0D0D0D" />
                  </View>
                  <Text style={{ fontSize: 26, fontWeight: '800', color: '#0D0D0D', letterSpacing: -0.5, marginBottom: 8 }}>Forgot Password?</Text>
                  <Text style={{ fontSize: 14, color: '#8E8E93', lineHeight: 21, marginBottom: 28 }}>
                    Enter your email and we'll send you a link to reset your password.
                  </Text>

                  <Text style={LBL}>Email</Text>
                  <View style={[ROW, { marginBottom: 24 }]}>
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

                  <TouchableOpacity
                    onPress={handleReset}
                    disabled={loading}
                    style={{ backgroundColor: '#0D0D0D', borderRadius: 14, paddingVertical: 16, alignItems: 'center' }}
                  >
                    {loading
                      ? <ActivityIndicator color="#fff" />
                      : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Send Reset Link</Text>}
                  </TouchableOpacity>
                </>
              )}

            </View>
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
  backgroundColor: '#FAFAFA', paddingHorizontal: 14,
};
const FINP: any = { flex: 1, paddingVertical: 14, fontSize: 14, color: '#0D0D0D' };
