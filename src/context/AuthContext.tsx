'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { auth } from '../../config/firebase';
import { getUser, setUser } from '../lib/firestore';
import type { UserProfile, UserRole } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string, role: UserRole, storeId?: string) => Promise<string>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setCurrentUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(u: User) {
    const p = await getUser(u.uid);
    setProfile(p);
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      // Reset to loading on every auth-state change so layouts don't check
      // profile before the Firestore load completes (e.g. after sign-in).
      setLoading(true);
      setCurrentUser(u);
      try {
        if (u) {
          await loadProfile(u);
        } else {
          setProfile(null);
        }
      } catch {
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });
    return unsub;
  }, []);

  async function signIn(email: string, password: string) {
    await signInWithEmailAndPassword(auth, email, password);
  }

  async function signUp(
    email: string,
    password: string,
    displayName: string,
    role: UserRole,
    storeId?: string
  ): Promise<string> {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    const profileData: Omit<UserProfile, 'createdAt'> = {
      uid: cred.user.uid,
      email,
      displayName,
      role,
      ...(storeId ? { storeId } : {}),
    };
    await setUser(cred.user.uid, profileData as UserProfile);
    // Proactively set profile so the layout guard doesn't see null before
    // onAuthStateChanged re-fires (which can happen BEFORE setUser completes).
    setProfile(profileData as UserProfile);
    return cred.user.uid;
  }

  async function signOut() {
    await firebaseSignOut(auth);
    setProfile(null);
  }

  async function refreshProfile() {
    // After createUserWithEmailAndPassword or signInWithEmailAndPassword, React state
    // may not have been updated yet (stale closure). Fall back to auth.currentUser.
    const u = user ?? auth.currentUser;
    if (u) await loadProfile(u);
  }

  async function sendPasswordReset(email: string) {
    await sendPasswordResetEmail(auth, email);
  }

  return (
    <AuthContext.Provider value={{ user, profile, role: profile?.role ?? null, loading, signIn, signUp, signOut, refreshProfile, sendPasswordReset }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
