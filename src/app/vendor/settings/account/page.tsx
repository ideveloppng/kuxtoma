'use client';

import { useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { setUser } from '../../../../lib/firestore';
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth } from '../../../../../config/firebase';
import toast from 'react-hot-toast';
import SettingsNav from '../_components/SettingsNav';

export default function AccountSettingsPage() {
  const { user, profile, refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [phone, setPhone]             = useState(profile?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPw, setCurrentPw]   = useState('');
  const [newPw, setNewPw]           = useState('');
  const [confirmPw, setConfirmPw]   = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw]   = useState(false);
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
      <SettingsNav />

      <div className="max-w-xl space-y-10">

        {/* ── Personal info ── */}
        <section>
          <h2 className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-4">Personal Info</h2>
          <form onSubmit={handleSaveProfile} className="border border-[#E5E5E5] bg-white">
            <div className="divide-y divide-[#E5E5E5]">

              <div className="px-6 py-4 flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Display Name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black"
                />
              </div>

              <div className="px-6 py-4 flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Email Address</label>
                <p className="text-sm text-[#AAAAAA] py-2">{profile?.email}</p>
              </div>

              <div className="px-6 py-4 flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black"
                />
              </div>

            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5]">
              <button
                type="submit"
                disabled={savingProfile}
                className="bg-black text-white px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-[#222] transition-colors disabled:opacity-40 flex items-center gap-2"
              >
                {savingProfile && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
                Save Profile
              </button>
            </div>
          </form>
        </section>

        {/* ── Change password ── */}
        <section>
          <h2 className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-4">Change Password</h2>
          <form onSubmit={handleChangePassword} className="border border-[#E5E5E5] bg-white">
            <div className="divide-y divide-[#E5E5E5]">

              <div className="px-6 py-4 flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Current Password</label>
                <div className="relative">
                  <input
                    type={showCurrentPw ? 'text' : 'password'}
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full border border-[#E5E5E5] px-4 py-3 pr-11 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#0A0A0A] p-1"
                    tabIndex={-1}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      {showCurrentPw
                        ? <><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></>
                        : <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>
                      }
                    </svg>
                  </button>
                </div>
              </div>

              <div className="px-6 py-4 flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full border border-[#E5E5E5] px-4 py-3 pr-11 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#0A0A0A] p-1"
                    tabIndex={-1}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      {showNewPw
                        ? <><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></>
                        : <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>
                      }
                    </svg>
                  </button>
                </div>
              </div>

              <div className="px-6 py-4 flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Confirm New Password</label>
                <input
                  type={showNewPw ? 'text' : 'password'}
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black"
                />
              </div>

            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center gap-4">
              <button
                type="submit"
                disabled={savingPw}
                className="bg-black text-white px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-[#222] transition-colors disabled:opacity-40 flex items-center gap-2"
              >
                {savingPw && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
                Change Password
              </button>
            </div>
          </form>
        </section>

      </div>
    </div>
  );
}
