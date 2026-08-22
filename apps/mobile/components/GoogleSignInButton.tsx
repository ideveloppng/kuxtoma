import { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, Pressable, ActivityIndicator } from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import Svg, { Path } from 'react-native-svg';
import type { AuthCredential } from 'firebase/auth';
import type { UserRole } from '@kuxtoma/core';
import { useAuth } from '../context/AuthContext';
import Toast from 'react-native-toast-message';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

function GoogleIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 48 48">
      <Path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <Path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <Path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0124 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <Path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 01-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </Svg>
  );
}

export default function GoogleSignInButton({ role }: { role: UserRole }) {
  const { completeGoogleSignIn, linkGoogleWithPassword } = useAuth();
  const [loading, setLoading] = useState(false);
  const [linkPrompt, setLinkPrompt] = useState<{ email: string; pendingCredential: AuthCredential } | null>(null);
  const [linkPassword, setLinkPassword] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);

  const [, , promptAsync] = Google.useIdTokenAuthRequest(
    { clientId: GOOGLE_CLIENT_ID },
    { scheme: 'kuxtoma' },
  );

  async function handlePress() {
    if (!GOOGLE_CLIENT_ID) {
      Toast.show({ type: 'error', text1: 'Google sign-in is not configured yet' });
      return;
    }
    setLoading(true);
    try {
      const result = await promptAsync();
      if (result.type !== 'success') return;
      const idToken = result.params?.id_token ?? result.authentication?.idToken;
      if (!idToken) {
        Toast.show({ type: 'error', text1: 'Google sign-in failed. Please try again.' });
        return;
      }
      const outcome = await completeGoogleSignIn(idToken, role);
      if (outcome.status === 'link-required') {
        setLinkPrompt({ email: outcome.email, pendingCredential: outcome.pendingCredential });
      }
      // On success, the root layout's auth-state effect handles navigation.
    } catch {
      Toast.show({ type: 'error', text1: 'Google sign-in failed. Please try again.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleLinkSubmit() {
    if (!linkPrompt) return;
    setLinkLoading(true);
    try {
      await linkGoogleWithPassword(linkPrompt.email, linkPassword, linkPrompt.pendingCredential);
      Toast.show({ type: 'success', text1: 'Google sign-in linked to your account' });
      setLinkPrompt(null);
      setLinkPassword('');
      // On success, the root layout's auth-state effect handles navigation.
    } catch {
      Toast.show({ type: 'error', text1: 'Incorrect password' });
    } finally {
      setLinkLoading(false);
    }
  }

  return (
    <>
      <TouchableOpacity
        onPress={handlePress}
        disabled={loading}
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
          borderWidth: 1, borderColor: '#E5E5E5', borderRadius: 12,
          paddingVertical: 14, opacity: loading ? 0.6 : 1,
        }}
      >
        {loading ? <ActivityIndicator size="small" color="#0D0D0D" /> : <GoogleIcon />}
        <Text style={{ fontSize: 14, fontWeight: '700', color: '#0D0D0D' }}>Continue with Google</Text>
      </TouchableOpacity>

      <Modal visible={!!linkPrompt} transparent animationType="fade" onRequestClose={() => setLinkPrompt(null)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 }}
          onPress={() => setLinkPrompt(null)}
        >
          <Pressable style={{ width: '100%', backgroundColor: '#fff', borderRadius: 20, padding: 20, gap: 14 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: '#0D0D0D' }}>Account Already Exists</Text>
            <Text style={{ fontSize: 13, color: '#737373', lineHeight: 19 }}>
              An account already exists for{' '}
              <Text style={{ fontWeight: '700', color: '#0D0D0D' }}>{linkPrompt?.email}</Text>
              {' '}with a password. Enter your password to sign in and link your Google account for next time.
            </Text>
            <TextInput
              value={linkPassword}
              onChangeText={setLinkPassword}
              placeholder="Your password"
              placeholderTextColor="#C7C7CC"
              secureTextEntry
              style={{
                backgroundColor: '#F2F2F7', borderRadius: 12, paddingHorizontal: 14,
                paddingVertical: 13, fontSize: 14, color: '#0D0D0D',
              }}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => { setLinkPrompt(null); setLinkPassword(''); }}
                style={{ flex: 1, paddingVertical: 13, borderRadius: 12, borderWidth: 1, borderColor: '#E5E5EA', alignItems: 'center' }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#737373' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleLinkSubmit}
                disabled={linkLoading}
                style={{ flex: 1, paddingVertical: 13, borderRadius: 12, backgroundColor: '#0D0D0D', alignItems: 'center', opacity: linkLoading ? 0.6 : 1 }}
              >
                {linkLoading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={{ fontSize: 13, fontWeight: '700', color: '#fff' }}>Sign In & Link</Text>}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
