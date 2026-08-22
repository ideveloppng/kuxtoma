import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut as firebaseSignOut,
  sendPasswordResetEmail, updatePassword, updateProfile, deleteUser,
  GoogleAuthProvider, signInWithCredential, linkWithCredential,
  type User, type AuthCredential, type AuthError,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { getUser, setUser } from '../lib/firestore';
import type { UserProfile, UserRole } from '@kuxtoma/core';

export type GoogleSignInResult =
  | { status: 'signed-in' }
  | { status: 'link-required'; email: string; pendingCredential: AuthCredential };

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<User>;
  signOut: () => Promise<void>;
  deleteCurrentUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  /** Completes a Google sign-in given an ID token obtained via
   *  `expo-auth-session`'s Google provider in the calling screen. Creates
   *  the Firestore profile for a first-time Google user. If the email
   *  already has a password-based account, returns `link-required` —
   *  the caller should collect the password and call
   *  `linkGoogleWithPassword` to finish linking. */
  completeGoogleSignIn: (idToken: string, role: UserRole) => Promise<GoogleSignInResult>;
  /** Completes a `link-required` Google sign-in: signs in with the
   *  existing password account, then attaches the pending Google
   *  credential so Google sign-in works for this account going forward. */
  linkGoogleWithPassword: (email: string, password: string, pendingCredential: AuthCredential) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUserState(u);
      if (u) {
        const p = await getUser(u.uid);
        setProfile(p);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
  }, []);

  async function signIn(email: string, password: string) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const p = await getUser(cred.user.uid);
    setProfile(p);
  }

  async function signUp(email: string, password: string, displayName: string): Promise<User> {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    return cred.user;
  }

  async function completeGoogleSignIn(idToken: string, role: UserRole): Promise<GoogleSignInResult> {
    const credential = GoogleAuthProvider.credential(idToken);
    try {
      const cred = await signInWithCredential(auth, credential);
      const existing = await getUser(cred.user.uid);
      if (!existing) {
        const profileData: Omit<UserProfile, 'createdAt'> = {
          uid: cred.user.uid,
          email: cred.user.email ?? '',
          displayName: cred.user.displayName ?? 'Vendor',
          role,
          emailVerified: true,
        };
        await setUser(cred.user.uid, profileData as UserProfile);
        setProfile(profileData as UserProfile);
      } else {
        setProfile(existing);
      }
      return { status: 'signed-in' };
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code === 'auth/account-exists-with-different-credential') {
        const pendingCredential = GoogleAuthProvider.credentialFromError(err as AuthError);
        const email = (err as { customData?: { email?: string } }).customData?.email;
        if (pendingCredential && email) {
          return { status: 'link-required', email, pendingCredential };
        }
      }
      throw err;
    }
  }

  async function linkGoogleWithPassword(email: string, password: string, pendingCredential: AuthCredential) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await linkWithCredential(cred.user, pendingCredential);
    const p = await getUser(cred.user.uid);
    setProfile(p);
  }

  async function signOut() {
    await firebaseSignOut(auth);
    setProfile(null);
  }

  async function deleteCurrentUser() {
    if (!user) return;
    await deleteUser(user);
    setProfile(null);
  }

  async function refreshProfile() {
    if (!user) return;
    const p = await getUser(user.uid);
    setProfile(p);
  }

  async function sendPasswordReset(email: string) {
    await sendPasswordResetEmail(auth, email);
  }

  async function changePassword(newPassword: string) {
    if (!user) throw new Error('Not signed in');
    await updatePassword(user, newPassword);
  }

  return (
    <AuthContext.Provider value={{
      user, profile, loading,
      signIn, signUp, signOut, deleteCurrentUser, refreshProfile,
      sendPasswordReset, changePassword,
      completeGoogleSignIn, linkGoogleWithPassword,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
