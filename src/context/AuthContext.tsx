'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  User,
  AuthCredential,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  linkWithCredential,
  signOut as firebaseSignOut,
  updateProfile,
  sendPasswordResetEmail,
  deleteUser,
} from 'firebase/auth';
import { auth, googleProvider } from '../../config/firebase';
import { getUser, setUser } from '../lib/firestore';
import type { UserProfile, UserRole } from '../lib/types';

export type GoogleSignInResult =
  | { status: 'signed-in' }
  | { status: 'link-required'; email: string; pendingCredential: AuthCredential };

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string, role: UserRole, storeId?: string) => Promise<string>;
  /** Creates only a Firebase Auth user — no Firestore write. Use when the
   *  profile should be written later (e.g. after email verification). */
  createAuthUser: (email: string, password: string, displayName: string) => Promise<string>;
  /** Deletes the currently-signed-in Auth user and clears context state.
   *  Used when a user wants to correct their email before verification. */
  deleteCurrentUser: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  /** Signs in (or registers, for a first-time Google user) with a Google
   *  popup. If the email already has a password-based account, returns
   *  `link-required` instead of throwing — the caller should collect the
   *  user's password and call `linkGoogleWithPassword` to finish linking. */
  signInWithGoogle: (role: UserRole, storeId?: string) => Promise<GoogleSignInResult>;
  /** Completes a `link-required` Google sign-in: signs in with the
   *  existing password account, then attaches the pending Google
   *  credential so Google sign-in works for this account going forward. */
  linkGoogleWithPassword: (email: string, password: string, pendingCredential: AuthCredential) => Promise<void>;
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
    setProfile(profileData as UserProfile);
    return cred.user.uid;
  }

  async function signInWithGoogle(role: UserRole, storeId?: string): Promise<GoogleSignInResult> {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const existing = await getUser(cred.user.uid);
      if (!existing) {
        const profileData: Omit<UserProfile, 'createdAt'> = {
          uid: cred.user.uid,
          email: cred.user.email ?? '',
          displayName: cred.user.displayName ?? 'Vendor',
          role,
          emailVerified: true,
          ...(storeId ? { storeId } : {}),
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
        const pendingCredential = GoogleAuthProvider.credentialFromError(err as import('firebase/auth').AuthError);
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

  async function createAuthUser(email: string, password: string, displayName: string): Promise<string> {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    // Set a provisional in-memory profile so the register-page layout guard
    // doesn't trip while the user is still on the verification step.
    setProfile({ uid: cred.user.uid, email, displayName, role: 'vendor' } as UserProfile);
    return cred.user.uid;
  }

  async function deleteCurrentUser() {
    const u = auth.currentUser;
    if (u) await deleteUser(u);
    setCurrentUser(null);
    setProfile(null);
  }

  async function signOut() {
    await firebaseSignOut(auth);
    setProfile(null);
  }

  async function refreshProfile() {
    const u = user ?? auth.currentUser;
    if (u) await loadProfile(u);
  }

  async function sendPasswordReset(email: string) {
    await sendPasswordResetEmail(auth, email);
  }

  return (
    <AuthContext.Provider value={{
      user, profile, role: profile?.role ?? null, loading,
      signIn, signUp, createAuthUser, deleteCurrentUser,
      signOut, refreshProfile, sendPasswordReset,
      signInWithGoogle, linkGoogleWithPassword,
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
