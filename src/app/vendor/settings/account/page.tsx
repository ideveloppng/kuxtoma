'use client';

import PasswordInput from '../../../../components/PasswordInput';
import { useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { setUser } from '../../../../lib/firestore';
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth } from '../../../../../config/firebase';
import toast from 'react-hot-toast';
import SettingsNav from '../_components/SettingsNav';
import Button from '../../../../components/Button';

export default function AccountSettingsPage() {
  const { user, profile, refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [phone, setPhone]             = useState(profile?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPw, setCurrentPw]   = useState('');
  const [newPw, setNewPw]           = useState('');
  const [confirmPw, setConfirmPw]   = useState('');
  const [savingPw, setSavingPw]     = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!displayName.trim()) { toast.error('Display name is required'); return; }
    setSavingProfile(true);
    try {
      await setUser(user.uid, { displayName: displayName.trim(), phone: phone.trim() || undefined }, 'vendor');
      await refreshProfile();
      toast.success('Profile updated');
    } catch {
      toast.error('Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !auth.currentUser) return;
    if (!currentPw || !newPw || !confirmPw) { toast.error('Fill in all fields'); return; }
    if (newPw.length < 6) { toast.error('New password must be at least 6 characters'); return; }
    if (newPw !== confirmPw) { toast.error('Passwords do not match'); return; }
    setSavingPw(true);
    try {
      const credential = EmailAuthProvider.credential(user.email!, currentPw);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      toast.success('Password changed successfully');
    } catch (err: any) {
      if (err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
        toast.error('Current password is incorrect');
      } else {
        toast.error('Failed to change password. Please try again.');
      }
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div>
      <h1 className="kd-title mb-6">Account</h1>
      <SettingsNav />

      <div className="max-w-2xl space-y-10">

        {/* ── Personal info ── */}
        <section>
          <h2 className="field-label mb-4">Personal Info</h2>
          <form onSubmit={handleSaveProfile} className="rounded-ui border border-hairline bg-page">
            <div className="divide-y divide-hairline">

              <div className="flex flex-col gap-1.5 px-6 py-4">
                <label className="field-label text-ink">Display Name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5 px-6 py-4">
                <label className="field-label">Email Address</label>
                <p className="py-2 text-sm text-muted">{profile?.email}</p>
              </div>

              <div className="flex flex-col gap-1.5 px-6 py-4">
                <label className="field-label text-ink">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
                />
              </div>

            </div>
            <div className="border-t border-hairline px-6 py-4">
              <Button type="submit" loading={savingProfile}>Save Profile</Button>
            </div>
          </form>
        </section>

        {/* ── Change password ── */}
        <section>
          <h2 className="field-label mb-4">Change Password</h2>
          <form onSubmit={handleChangePassword} className="rounded-ui border border-hairline bg-page">
            <div className="divide-y divide-hairline">

              <div className="px-6 py-4">
                <PasswordInput label="Current Password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} placeholder="Enter current password" />
              </div>

              <div className="px-6 py-4">
                <PasswordInput label="New Password" value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="At least 6 characters" />
              </div>

              <div className="px-6 py-4">
                <PasswordInput label="Confirm New Password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} placeholder="Repeat new password" />
              </div>

            </div>
            <div className="flex items-center gap-4 border-t border-hairline px-6 py-4">
              <Button type="submit" loading={savingPw}>Change Password</Button>
            </div>
          </form>
        </section>

      </div>
    </div>
  );
}
