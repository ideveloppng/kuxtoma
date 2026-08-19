import { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { setUser } from '../../../lib/firestore';
import Toast from 'react-native-toast-message';

export default function AccountSettingsScreen() {
  const router = useRouter();
  const { user, profile, refreshProfile, changePassword } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  async function handleSaveProfile() {
    if (!user) return;
    if (!displayName.trim()) {
      Toast.show({ type: 'error', text1: 'Display name is required' });
      return;
    }
    setSavingProfile(true);
    try {
      await setUser(user.uid, { displayName: displayName.trim(), phone: phone.trim() || undefined }, 'vendor');
      await refreshProfile();
      Toast.show({ type: 'success', text1: 'Profile updated' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update profile' });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword() {
    if (!newPw || !confirmPw) {
      Toast.show({ type: 'error', text1: 'Fill in all password fields' });
      return;
    }
    if (newPw.length < 6) {
      Toast.show({ type: 'error', text1: 'Password must be at least 6 characters' });
      return;
    }
    if (newPw !== confirmPw) {
      Toast.show({ type: 'error', text1: 'Passwords do not match' });
      return;
    }
    setSavingPw(true);
    try {
      await changePassword(newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      Toast.show({ type: 'success', text1: 'Password changed' });
    } catch (err: any) {
      const msg = err?.code === 'auth/requires-recent-login'
        ? 'Please sign out and sign in again before changing your password.'
        : 'Failed to change password. Try again.';
      Toast.show({ type: 'error', text1: msg });
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {/* ── Dark header ── */}
        <SafeAreaView edges={['top']} style={{ backgroundColor: '#000' }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
              >
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }}>My Account</Text>
                <Text style={{ color: '#8E8E93', fontSize: 12, marginTop: 2 }}>{profile?.email}</Text>
              </View>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Light body ── */}
        <View style={{
          flex: 1, backgroundColor: '#F2F2F7', borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingTop: 20, paddingHorizontal: 16, paddingBottom: 48, gap: 20,
        }}>

          {/* ── Personal info card ── */}
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
              Personal Info
            </Text>
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>

              {/* Display name */}
              <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#8E8E93', marginBottom: 6 }}>Display Name</Text>
                <TextInput
                  style={{ fontSize: 15, color: '#0D0D0D', fontWeight: '500' }}
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Your full name"
                  placeholderTextColor="#C7C7CC"
                  returnKeyType="next"
                />
              </View>

              {/* Email (read-only) */}
              <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#8E8E93', marginBottom: 6 }}>Email Address</Text>
                <Text style={{ fontSize: 15, color: '#C7C7CC', fontWeight: '500' }}>{profile?.email}</Text>
              </View>

              {/* Phone */}
              <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#8E8E93', marginBottom: 6 }}>Phone Number</Text>
                <TextInput
                  style={{ fontSize: 15, color: '#0D0D0D', fontWeight: '500' }}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="+234 800 000 0000"
                  placeholderTextColor="#C7C7CC"
                  keyboardType="phone-pad"
                />
              </View>
            </View>

            <TouchableOpacity
              onPress={handleSaveProfile}
              disabled={savingProfile}
              style={{
                backgroundColor: '#6B6CF4', borderRadius: 14, paddingVertical: 14,
                alignItems: 'center', marginTop: 12, opacity: savingProfile ? 0.6 : 1,
              }}
            >
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>
                {savingProfile ? 'Saving…' : 'Save Profile'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* ── Change password card ── */}
          <View>
            <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 }}>
              Change Password
            </Text>
            <View style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>

              {/* New password */}
              <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#F2F2F7' }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#8E8E93', marginBottom: 6 }}>New Password</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TextInput
                    style={{ flex: 1, fontSize: 15, color: '#0D0D0D', fontWeight: '500' }}
                    value={newPw}
                    onChangeText={setNewPw}
                    placeholder="At least 6 characters"
                    placeholderTextColor="#C7C7CC"
                    secureTextEntry={!showNewPw}
                    returnKeyType="next"
                  />
                  <TouchableOpacity onPress={() => setShowNewPw((v) => !v)} style={{ padding: 4 }}>
                    <Ionicons name={showNewPw ? 'eye-off-outline' : 'eye-outline'} size={18} color="#C7C7CC" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Confirm password */}
              <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#8E8E93', marginBottom: 6 }}>Confirm New Password</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TextInput
                    style={{ flex: 1, fontSize: 15, color: '#0D0D0D', fontWeight: '500' }}
                    value={confirmPw}
                    onChangeText={setConfirmPw}
                    placeholder="Repeat new password"
                    placeholderTextColor="#C7C7CC"
                    secureTextEntry={!showNewPw}
                    returnKeyType="done"
                    onSubmitEditing={handleChangePassword}
                  />
                </View>
              </View>
            </View>

            <View style={{ backgroundColor: '#FFF7ED', borderRadius: 12, padding: 12, marginTop: 10, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Ionicons name="information-circle-outline" size={16} color="#D97706" style={{ marginTop: 1 }} />
              <Text style={{ flex: 1, color: '#92400E', fontSize: 12, lineHeight: 18 }}>
                If you just signed in with Google or you recently changed your password, you may need to sign out and sign back in before changing it again.
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleChangePassword}
              disabled={savingPw}
              style={{
                backgroundColor: '#0D0D0D', borderRadius: 14, paddingVertical: 14,
                alignItems: 'center', marginTop: 12, opacity: savingPw ? 0.6 : 1,
              }}
            >
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>
                {savingPw ? 'Changing…' : 'Change Password'}
              </Text>
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
