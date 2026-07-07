'use client';

import { useState, useRef, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import { createStore, setUser, checkSlugAvailable } from '../../../lib/firestore';
import { Input } from '../../../components/Input';
import Button from '../../../components/Button';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../config/firebase';
import toast from 'react-hot-toast';
import { sendEmail } from '../../../lib/sendEmail';
import Link from 'next/link';
import { z } from 'zod';
import { auth } from '../../../../config/firebase';
import Image from 'next/image';

// ─── Validation ────────────────────────────────────────────────────────────────

const registerSchema = z.object({
  email:        z.string().email('Invalid email address'),
  password:     z.string().min(8, 'Password must be at least 8 characters'),
  displayName:  z.string().min(2, 'Full name required'),
  storeName:    z.string().min(2, 'Store name required'),
  category:     z.string().min(2, 'Category required'),
  contactPhone: z.string().min(7, 'Phone number is required'),
  taxId:        z.string().optional(),
});

type Tab = 'register' | 'login';

const CATEGORIES = [
  'Fashion & Apparel', 'Electronics', 'Food & Beverages', 'Health & Beauty',
  'Home & Garden', 'Sports & Outdoors', 'Books & Education', 'Arts & Crafts', 'Other',
];

const FEATURES = [
  { label: 'Zero commission',    desc: 'Keep every naira you earn. No platform cut.' },
  { label: 'Live in < 24 hours', desc: 'Applications reviewed and approved same day.' },
  { label: 'Payments built-in',  desc: 'Bank transfer and online payments from day one.' },
];

// ─── Eye icon SVGs ─────────────────────────────────────────────────────────────

function EyeOn() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}

function EyeOff() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

// ─── PasswordInput ─────────────────────────────────────────────────────────────

function PasswordInput({
  label,
  placeholder,
  value,
  onChange,
  error,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          className={`w-full border px-4 py-3 pr-11 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-black transition-colors ${
            error ? 'border-red-400' : 'border-[#E5E5E5]'
          }`}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          tabIndex={-1}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#0A0A0A] transition-colors p-1"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff /> : <EyeOn />}
        </button>
      </div>
      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

// ─── LogoUpload ────────────────────────────────────────────────────────────────

function LogoUpload({
  preview,
  onChange,
}: {
  preview: string | null;
  onChange: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
        Store Logo <span className="text-[#737373] normal-case tracking-normal font-normal text-[11px]">(optional)</span>
      </label>
      <div className="flex items-center gap-4">
        {/* Preview square */}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-16 h-16 border border-[#E5E5E5] bg-[#F5F5F5] flex items-center justify-center flex-shrink-0 hover:border-black transition-colors overflow-hidden relative group"
        >
          {preview ? (
            <Image src={preview} alt="Logo preview" fill className="object-cover" />
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#AAAAAA" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="0"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
          )}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
        </button>

        {/* Upload button + hint */}
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-left text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
          >
            {preview ? 'Change logo' : 'Upload logo'}
          </button>
          <p className="text-[11px] text-[#AAAAAA]">PNG, JPG or WebP · Max 2MB</p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onChange(file);
        }}
      />
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

function VendorRegisterPageInner() {
  const { signUp, signIn, sendPasswordReset } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const refCode = searchParams.get('ref');

  const [tab, setTab]         = useState<Tab>('register');
  const [loading, setLoading] = useState(false);
  const [verifyStep,    setVerifyStep]    = useState(false);
  const [verifyUid,     setVerifyUid]     = useState('');
  const [verifyEmail,   setVerifyEmail]   = useState('');
  const [verifyCode,    setVerifyCode]    = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [logoFile, setLogoFile]       = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [errors, setErrors]   = useState<Record<string, string>>({});

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPw, setLoginPw]       = useState('');

  const [showForgot,    setShowForgot]    = useState(false);
  const [resetEmail,    setResetEmail]    = useState('');
  const [resetSent,     setResetSent]     = useState(false);
  const [resetLoading,  setResetLoading]  = useState(false);

  async function handlePasswordReset(e: React.FormEvent) {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetLoading(true);
    try {
      await sendPasswordReset(resetEmail.trim());
      setResetSent(true);
    } catch {
      toast.error('Could not send reset email. Check the address and try again.');
    } finally {
      setResetLoading(false);
    }
  }

  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const [form, setForm] = useState({
    email: '', password: '', displayName: '', storeName: '',
    category: '', taxId: '', contactPhone: '',
    referralCode: refCode ?? '',
  });

  // Revoke preview URL on unmount to avoid memory leaks
  useEffect(() => {
    return () => { if (logoPreview) URL.revokeObjectURL(logoPreview); };
  }, [logoPreview]);

  function set(field: string, value: string) {
    setForm((p) => ({ ...p, [field]: value }));
    setErrors((p) => ({ ...p, [field]: '' }));
  }

  function handleLogoChange(file: File) {
    setLogoFile(file);
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoPreview(URL.createObjectURL(file));
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrors({});

    const result = registerSchema.safeParse(form);
    if (!result.success) {
      const fe: Record<string, string> = {};
      result.error.issues.forEach((i) => { if (i.path[0]) fe[i.path[0] as string] = i.message; });
      setErrors(fe);
      setLoading(false);
      return;
    }

    if (!agreedToTerms) {
      toast.error('You must read and agree to the Vendor Agreement before registering.');
      setLoading(false);
      return;
    }

    try {
      // Step 1: resolve referral code — check influencer programme first, then vendor referrals.
      // A code belongs to exactly one entity; influencers are checked first.
      let referredById: string | undefined;
      let influencerReferredById: string | undefined;
      const enteredCode = form.referralCode.trim().toUpperCase();
      if (enteredCode) {
        try {
          const infRes = await fetch(
            `/api/influencer/lookup?code=${encodeURIComponent(enteredCode)}&vendorEmail=${encodeURIComponent(form.email)}`
          );
          const { influencerId } = await infRes.json();
          if (influencerId) {
            influencerReferredById = influencerId;
          } else {
            // Not an influencer code — try vendor referral code
            const vendorRes = await fetch(`/api/referral/lookup?code=${encodeURIComponent(enteredCode)}`);
            const { vendorId } = await vendorRes.json();
            if (vendorId) referredById = vendorId;
          }
        } catch {
          // non-fatal — registration proceeds without referral credit
        }
      }

      // Step 2: create auth account + vendor profile — returns the new UID directly
      const uid = await signUp(form.email, form.password, form.displayName, 'vendor');

      // Step 2: upload logo (optional)
      let logoUrl: string | undefined;
      if (logoFile) {
        const logoRef = ref(storage, `vendor-logos/${uid}/logo`);
        await uploadBytes(logoRef, logoFile);
        logoUrl = await getDownloadURL(logoRef);
      }

      // Step 3: upload registration document (optional)
      let registrationDocUrl: string | undefined;
      if (docFile) {
        const docRef = ref(storage, `vendor-docs/${uid}/${docFile.name}`);
        await uploadBytes(docRef, docFile);
        registrationDocUrl = await getDownloadURL(docRef);
      }

      // Step 4: create the store document — ensure slug is unique
      let slug = form.storeName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      if (!(await checkSlugAvailable(slug))) {
        let n = 2;
        while (!(await checkSlugAvailable(`${slug}-${n}`))) n++;
        slug = `${slug}-${n}`;
      }
      const storeId = await createStore({
        vendorId: uid,
        vendorEmail: form.email,
        name: form.storeName,
        slug,
        description: '',
        category: form.category,
        contactEmail: form.email,
        contactPhone: form.contactPhone,
        status: 'pending',
        taxId: form.taxId,
        registrationDocUrl,
        logoUrl,
        enableOnlinePayments: false,
        enableBankTransfer: true,
        plan: 'starter',
        planStatus: 'active',
      });

      // Step 5: link storeId + referral attribution back to the vendor profile
      await setUser(uid, {
        storeId,
        ...(referredById            ? { referredById }            : {}),
        ...(influencerReferredById  ? { influencerReferredById }  : {}),
      }, 'vendor');

      sendEmail('admin_new_vendor', {
        storeName: form.storeName,
        vendorEmail: form.email,
        category: form.category,
      });

      // Send verification code
      try {
        await fetch('/api/send-verification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid, email: form.email, displayName: form.displayName, role: 'vendor' }),
        });
      } catch {
        toast.error('Could not send verification email — use Resend code below.');
      }

      setVerifyUid(uid);
      setVerifyEmail(form.email);
      setVerifyStep(true);
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code === 'auth/email-already-in-use') {
        toast.error('An account with this email already exists. Use Sign In instead.');
        setTab('login');
        setLoginEmail(form.email);
      } else {
        const msg = err instanceof Error ? err.message : 'Registration failed';
        toast.error(msg);
        console.error('[register]', err);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await signIn(loginEmail, loginPw);
      router.push('/vendor');
    } catch {
      toast.error('Invalid email or password');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (verifyCode.length !== 6) { toast.error('Enter the 6-digit code from your email.'); return; }
    setVerifyLoading(true);
    try {
      const res = await fetch('/api/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: verifyUid, code: verifyCode }),
      });
      if (!res.ok) {
        const { error } = await res.json();
        toast.error(error === 'expired_code' ? 'Code expired. Click "Resend code" to get a new one.' : 'Incorrect code. Please try again.');
        return;
      }
      toast.success('Email verified!');
      router.push('/vendor');
    } catch {
      toast.error('Verification failed. Please try again.');
    } finally {
      setVerifyLoading(false);
    }
  }

  async function handleResendCode() {
    if (!verifyUid || !verifyEmail) return;
    try {
      await fetch('/api/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: verifyUid, email: verifyEmail, displayName: form.displayName, role: 'vendor' }),
      });
      setVerifyCode('');
      toast.success('New code sent. Check your inbox.');
    } catch {
      toast.error('Could not resend. Please try again.');
    }
  }

  if (verifyStep) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center px-5">
        <div className="w-full max-w-md">
          <div className="border border-[#E5E5E5] bg-white">
            <div className="px-6 py-4 border-b border-[#E5E5E5]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Verify your email</p>
            </div>
            <form onSubmit={handleVerify}>
              <div className="px-6 py-8 space-y-5">
                <div className="w-12 h-12 bg-accent flex items-center justify-center">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tighter text-[#0A0A0A] mb-1">Check your inbox</h2>
                  <p className="text-sm text-[#737373] leading-relaxed">
                    We sent a 6-digit code to <strong className="text-[#0A0A0A]">{verifyEmail}</strong>. Enter it below to verify your account. The code expires in 10 minutes.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Verification Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full border border-[#E5E5E5] px-4 py-4 text-3xl font-bold text-center tracking-[0.5em] bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#CCCCCC] focus:outline-none focus:border-black transition-colors"
                    autoFocus
                  />
                </div>
              </div>
              <div className="px-6 py-5 border-t border-[#E5E5E5] space-y-3">
                <button
                  type="submit"
                  disabled={verifyLoading || verifyCode.length !== 6}
                  className="w-full bg-black text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {verifyLoading && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin" />}
                  Verify & Continue
                </button>
                <button
                  type="button"
                  onClick={handleResendCode}
                  className="w-full text-center text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                >
                  Resend code
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">

      {/* ── Left panel ──────────────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[44%] xl:w-1/2 flex-shrink-0 sticky top-0 h-screen flex-col overflow-hidden">
        {/* Commerce illustration */}
        <svg
          viewBox="0 0 540 760"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute inset-0 w-full h-full"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="540" height="760" fill="#0A0A0A"/>

          {/* Subtle grid lines */}
          <line x1="0" y1="120" x2="540" y2="120" stroke="white" strokeOpacity="0.03" strokeWidth="1"/>
          <line x1="0" y1="620" x2="540" y2="620" stroke="white" strokeOpacity="0.03" strokeWidth="1"/>
          <line x1="90" y1="0" x2="90" y2="760" stroke="white" strokeOpacity="0.03" strokeWidth="1"/>
          <line x1="450" y1="0" x2="450" y2="760" stroke="white" strokeOpacity="0.03" strokeWidth="1"/>

          {/* ── Store window frame ── */}
          <rect x="75" y="150" width="390" height="430" stroke="white" strokeOpacity="0.08" strokeWidth="1" fill="white" fillOpacity="0.015"/>

          {/* Store header bar */}
          <rect x="75" y="150" width="390" height="52" fill="white" fillOpacity="0.06"/>
          {/* Traffic-light dots */}
          <circle cx="102" cy="176" r="5" fill="white" fillOpacity="0.18"/>
          <circle cx="120" cy="176" r="5" fill="white" fillOpacity="0.09"/>
          <circle cx="138" cy="176" r="5" fill="white" fillOpacity="0.06"/>
          {/* Store name bar */}
          <rect x="210" y="167" width="110" height="18" rx="1" fill="white" fillOpacity="0.09"/>

          {/* ── Product card grid (3×2) ── */}
          {/* Row 1 */}
          <rect x="95"  y="222" width="108" height="128" stroke="white" strokeOpacity="0.08" strokeWidth="1"/>
          <rect x="95"  y="222" width="108" height="76"  fill="white" fillOpacity="0.05"/>
          <rect x="105" y="308" width="64" height="7" rx="1" fill="white" fillOpacity="0.14"/>
          <rect x="105" y="322" width="44" height="6" rx="1" fill="white" fillOpacity="0.07"/>

          <rect x="216" y="222" width="108" height="128" stroke="white" strokeOpacity="0.08" strokeWidth="1"/>
          <rect x="216" y="222" width="108" height="76"  fill="white" fillOpacity="0.08"/>
          <rect x="226" y="308" width="64" height="7" rx="1" fill="white" fillOpacity="0.14"/>
          <rect x="226" y="322" width="44" height="6" rx="1" fill="white" fillOpacity="0.07"/>

          <rect x="337" y="222" width="108" height="128" stroke="white" strokeOpacity="0.08" strokeWidth="1"/>
          <rect x="337" y="222" width="108" height="76"  fill="white" fillOpacity="0.04"/>
          <rect x="347" y="308" width="64" height="7" rx="1" fill="white" fillOpacity="0.14"/>
          <rect x="347" y="322" width="44" height="6" rx="1" fill="white" fillOpacity="0.07"/>

          {/* Row 2 */}
          <rect x="95"  y="366" width="108" height="128" stroke="white" strokeOpacity="0.08" strokeWidth="1"/>
          <rect x="95"  y="366" width="108" height="76"  fill="white" fillOpacity="0.04"/>
          <rect x="105" y="452" width="64" height="7" rx="1" fill="white" fillOpacity="0.14"/>
          <rect x="105" y="466" width="44" height="6" rx="1" fill="white" fillOpacity="0.07"/>

          <rect x="216" y="366" width="108" height="128" stroke="white" strokeOpacity="0.08" strokeWidth="1"/>
          <rect x="216" y="366" width="108" height="76"  fill="white" fillOpacity="0.07"/>
          <rect x="226" y="452" width="64" height="7" rx="1" fill="white" fillOpacity="0.14"/>
          <rect x="226" y="466" width="44" height="6" rx="1" fill="white" fillOpacity="0.07"/>

          <rect x="337" y="366" width="108" height="128" stroke="white" strokeOpacity="0.08" strokeWidth="1"/>
          <rect x="337" y="366" width="108" height="76"  fill="white" fillOpacity="0.04"/>
          <rect x="347" y="452" width="64" height="7" rx="1" fill="white" fillOpacity="0.14"/>
          <rect x="347" y="466" width="44" height="6" rx="1" fill="white" fillOpacity="0.07"/>

          {/* ── Analytics bar row ── */}
          <rect x="95" y="510" width="350" height="56" stroke="white" strokeOpacity="0.06" strokeWidth="1" fill="white" fillOpacity="0.025"/>
          {/* Bar chart */}
          <rect x="112" y="526" width="18" height="28" rx="1" fill="white" fillOpacity="0.1"/>
          <rect x="138" y="534" width="18" height="20" rx="1" fill="white" fillOpacity="0.07"/>
          <rect x="164" y="520" width="18" height="34" rx="1" fill="white" fillOpacity="0.14"/>
          <rect x="190" y="529" width="18" height="25" rx="1" fill="white" fillOpacity="0.08"/>
          <rect x="216" y="516" width="18" height="38" rx="1" fill="white" fillOpacity="0.12"/>
          {/* Label lines right */}
          <rect x="258" y="524" width="70" height="6" rx="1" fill="white" fillOpacity="0.09"/>
          <rect x="258" y="538" width="50" height="6" rx="1" fill="white" fillOpacity="0.06"/>
          <rect x="350" y="524" width="40" height="10" rx="1" fill="white" fillOpacity="0.14"/>

          {/* ── Floating order card — top right ── */}
          <rect x="346" y="72" width="172" height="58" rx="2" fill="white" fillOpacity="0.05" stroke="white" strokeOpacity="0.1" strokeWidth="1"/>
          <rect x="360" y="85" width="10" height="10" rx="1" fill="white" fillOpacity="0.2"/>
          <rect x="378" y="86" width="90" height="7" rx="1" fill="white" fillOpacity="0.12"/>
          <rect x="378" y="100" width="60" height="5" rx="1" fill="white" fillOpacity="0.06"/>
          <rect x="480" y="84" width="24" height="12" rx="1" fill="white" fillOpacity="0.12"/>

          {/* ── Floating shopping cart card — left ── */}
          <rect x="12" y="252" width="52" height="52" rx="2" fill="white" fillOpacity="0.04" stroke="white" strokeOpacity="0.1" strokeWidth="1"/>
          <path d="M22 266 L27 278 L52 278" stroke="white" strokeOpacity="0.2" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
          <rect x="29" y="281" width="6" height="6" rx="3" fill="white" fillOpacity="0.14"/>
          <rect x="45" y="281" width="6" height="6" rx="3" fill="white" fillOpacity="0.14"/>
          <circle cx="53" cy="261" r="7" fill="white" fillOpacity="0.12"/>
          <rect x="50" y="258" width="6" height="6" rx="1" fill="white" fillOpacity="0.1"/>

          {/* ── Floating payment tag — left ── */}
          <rect x="12" y="420" width="54" height="68" rx="2" fill="white" fillOpacity="0.04" stroke="white" strokeOpacity="0.08" strokeWidth="1"/>
          <rect x="20" y="432" width="38" height="28" rx="1" fill="white" fillOpacity="0.04"/>
          <rect x="20" y="468" width="28" height="5" rx="1" fill="white" fillOpacity="0.1"/>
          <rect x="20" y="479" width="20" height="4" rx="1" fill="white" fillOpacity="0.06"/>

          {/* ── Gradient fade top & bottom ── */}
          <defs>
            <linearGradient id="vr-fade-top" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0"   stopColor="#0A0A0A" stopOpacity="0.55"/>
              <stop offset="0.28" stopColor="#0A0A0A" stopOpacity="0"/>
            </linearGradient>
            <linearGradient id="vr-fade-bottom" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0.68" stopColor="#0A0A0A" stopOpacity="0"/>
              <stop offset="1"   stopColor="#0A0A0A" stopOpacity="0.65"/>
            </linearGradient>
          </defs>
          <rect width="540" height="760" fill="url(#vr-fade-top)"/>
          <rect width="540" height="760" fill="url(#vr-fade-bottom)"/>
        </svg>

        <div className="relative z-10 flex flex-col justify-between h-full px-10 xl:px-14 py-10">
          <Link href="/" className="w-fit"><Image src="/logo-white.png" alt="Kuxtoma" width={100} height={28} className="h-6 w-auto object-contain" /></Link>

          <div className="max-w-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40 mb-5">Vendor Portal</p>
            <h2 className="text-3xl xl:text-4xl font-bold tracking-tighter text-white leading-tight mb-5">
              The platform for<br />ambitious vendors.
            </h2>
            <p className="text-sm text-white/50 leading-relaxed">
              Join thousands of vendors already selling across Nigeria. Set up your store, accept payments, and manage orders — all from one dashboard.
            </p>
          </div>

          <div className="space-y-6">
            <div className="space-y-4">
              {FEATURES.map((f) => (
                <div key={f.label} className="flex items-start gap-3">
                  <div className="w-5 h-5 bg-white flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg width="10" height="10" viewBox="0 0 12 10" fill="none">
                      <path d="M1 5l3.5 3.5L11 1" stroke="#000" strokeWidth="1.8" strokeLinecap="square"/>
                    </svg>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-white">{f.label}</p>
                    <p className="text-[11px] text-white/40 mt-0.5">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-white/10 pt-5">
              <p className="text-sm text-white/60 italic leading-relaxed mb-3">
                &ldquo;I went from zero to accepting orders in the same afternoon I registered.&rdquo;
              </p>
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 bg-gradient-to-br from-orange-400 to-amber-300 flex items-center justify-center flex-shrink-0">
                  <span className="text-[9px] font-bold text-white">AO</span>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white">Adaeze O.</p>
                  <p className="text-[10px] text-white/40">Fashion Retailer, Lagos</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Right panel ─────────────────────────────────────────────── */}
      <div className="flex-1 min-h-screen bg-[#F5F5F5] flex flex-col">

        {/* Mobile header */}
        <header className="lg:hidden h-14 bg-white border-b border-[#E5E5E5] flex items-center justify-between px-5 flex-shrink-0">
          <Link href="/"><Image src="/logo.png" alt="Kuxtoma" width={100} height={28} className="h-6 w-auto object-contain" /></Link>
          <Link href="/" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">
            ← Home
          </Link>
        </header>

        <div className="flex-1 flex flex-col items-center justify-start px-5 sm:px-8 py-8 lg:py-12">
          <div className="w-full max-w-md">

            {/* Desktop back */}
            <Link href="/" className="hidden lg:inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors mb-8">
              ← Back to Homepage
            </Link>

            {/* Heading */}
            <div className="mb-7">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">Vendor Portal</p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tighter text-[#0A0A0A]">
                {tab === 'register' ? 'Open your store' : 'Welcome back'}
              </h1>
            </div>

            {/* Tab switcher */}
            <div className="flex border border-[#E5E5E5] bg-white mb-6 w-fit">
              {(['register', 'login'] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 transition-colors ${
                    tab === t ? 'bg-accent text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
                  }`}
                >
                  {t === 'register' ? 'Register' : 'Sign In'}
                </button>
              ))}
            </div>

            {/* ── Register form ── */}
            {tab === 'register' ? (
              <form onSubmit={handleRegister} className="border border-[#E5E5E5] bg-white">

                {/* Account details */}
                <div className="px-6 py-4 border-b border-[#E5E5E5]">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Account Details</p>
                </div>
                <div className="px-6 py-5 space-y-4">
                  <Input
                    label="Full Name" placeholder="Jane Doe"
                    value={form.displayName} onChange={(e) => set('displayName', e.target.value)}
                    error={errors.displayName}
                  />
                  <Input
                    label="Email Address" type="email" placeholder="you@example.com"
                    value={form.email} onChange={(e) => set('email', e.target.value)}
                    error={errors.email}
                  />
                  <PasswordInput
                    label="Password" placeholder="Min. 8 characters"
                    value={form.password} onChange={(e) => set('password', e.target.value)}
                    error={errors.password}
                  />
                </div>

                {/* Store details */}
                <div className="px-6 py-5 border-t border-[#E5E5E5] space-y-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Store Details</p>

                  {/* Store logo */}
                  <LogoUpload preview={logoPreview} onChange={handleLogoChange} />

                  <Input
                    label="Store Name" placeholder="My Awesome Store"
                    value={form.storeName} onChange={(e) => set('storeName', e.target.value)}
                    error={errors.storeName}
                  />

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Category</label>
                    <select
                      value={form.category}
                      onChange={(e) => set('category', e.target.value)}
                      className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                    >
                      <option value="">Select category</option>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    {errors.category && <p className="text-[11px] text-red-600">{errors.category}</p>}
                  </div>

                  <Input
                    label="Phone Number" type="tel" placeholder="+234..."
                    value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)}
                    error={errors.contactPhone}
                  />

                  <Input
                    label="Tax ID / RC Number (optional)" placeholder="RC123456"
                    value={form.taxId} onChange={(e) => set('taxId', e.target.value)}
                  />

                  <Input
                    label="Referral Code (optional)"
                    placeholder="e.g. A1B2C3D4"
                    value={form.referralCode}
                    onChange={(e) => set('referralCode', e.target.value.toUpperCase())}
                  />

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                      Registration Document{' '}
                      <span className="text-[#737373] normal-case tracking-normal font-normal text-[11px]">(optional)</span>
                    </label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                      className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-accent file:mr-4 file:border-0 file:bg-accent file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
                    />
                  </div>
                </div>

                <div className="px-6 py-5 border-t border-[#E5E5E5] space-y-4">
                  {/* Explicit vendor agreement checkbox */}
                  <label className={`flex items-start gap-3 cursor-pointer group ${!agreedToTerms && errors.agreedToTerms ? 'opacity-100' : ''}`}>
                    <div className="relative flex-shrink-0 mt-0.5">
                      <input
                        type="checkbox"
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="sr-only"
                      />
                      <div className={`w-4 h-4 border flex items-center justify-center transition-colors ${
                        agreedToTerms ? 'bg-black border-black' : 'bg-[#F5F5F5] border-[#E5E5E5] group-hover:border-black'
                      }`}>
                        {agreedToTerms && (
                          <svg width="9" height="7" viewBox="0 0 12 10" fill="none">
                            <path d="M1 5l3.5 3.5L11 1" stroke="white" strokeWidth="1.8" strokeLinecap="square"/>
                          </svg>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] text-[#737373] leading-relaxed">
                      I confirm that I am an independent seller and not an agent of Kuxtoma. I take full legal and financial responsibility for all transactions, products, and customer interactions on my store. I will not use this platform for any fraudulent, deceptive, or unlawful purpose. I have read and agree to the{' '}
                      <Link href="/legal/terms" target="_blank" className="text-[#0A0A0A] font-bold underline underline-offset-2 hover:text-accent transition-colors">
                        Vendor Terms of Service
                      </Link>.
                    </span>
                  </label>

                  <Button type="submit" loading={loading} disabled={!agreedToTerms} className="w-full justify-center">
                    Submit Application
                  </Button>
                  <p className="text-[11px] text-[#737373] leading-relaxed">
                    Your store will be reviewed by an admin before going live. You will be notified once approved.
                  </p>
                </div>
              </form>

            ) : (

              /* ── Login form ── */
              <div className="border border-[#E5E5E5] bg-white">
                <form onSubmit={handleLogin}>
                  <div className="px-6 py-4 border-b border-[#E5E5E5]">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Vendor Sign In</p>
                  </div>
                  <div className="px-6 py-5 space-y-4">
                    <Input
                      label="Email Address" type="email" placeholder="you@example.com"
                      value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)}
                    />
                    <div className="space-y-1.5">
                      <PasswordInput
                        label="Password" placeholder="Your password"
                        value={loginPw} onChange={(e) => setLoginPw(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => { setShowForgot((v) => !v); setResetSent(false); setResetEmail(loginEmail); }}
                        className="text-sm text-[#737373] hover:text-[#0A0A0A] underline underline-offset-2 transition-colors"
                      >
                        Forgot password?
                      </button>
                    </div>
                  </div>
                  <div className="px-6 py-5 border-t border-[#E5E5E5] space-y-4">
                    <Button type="submit" loading={loading} className="w-full justify-center">
                      Sign In
                    </Button>
                    <p className="text-[11px] text-[#737373]">
                      Don&apos;t have a store yet?{' '}
                      <button
                        type="button"
                        onClick={() => setTab('register')}
                        className="font-bold text-[#0A0A0A] hover:underline"
                      >
                        Register here
                      </button>
                    </p>
                  </div>
                </form>

                {showForgot && (
                  <div className="border-t border-[#E5E5E5] px-6 py-5 bg-[#F9F9F9]">
                    {resetSent ? (
                      <div className="space-y-2">
                        <p className="text-sm font-bold text-[#0A0A0A]">Check your inbox</p>
                        <p className="text-[11px] text-[#737373]">
                          A password reset link has been sent to <strong>{resetEmail}</strong>. Check your spam folder if you don&apos;t see it.
                        </p>
                        <button
                          onClick={() => { setShowForgot(false); setResetSent(false); }}
                          className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                        >
                          ← Back to sign in
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handlePasswordReset} className="space-y-3">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Reset Password</p>
                        <Input
                          type="email" required
                          placeholder="Enter your email address"
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                        />
                        <Button type="submit" loading={resetLoading} size="sm" className="w-full justify-center">
                          Send Reset Link
                        </Button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Footer links */}
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link href="/legal/terms"   className="text-[10px] text-[#AAAAAA] hover:text-[#737373] transition-colors">Terms</Link>
              <Link href="/legal/privacy" className="text-[10px] text-[#AAAAAA] hover:text-[#737373] transition-colors">Privacy</Link>
              <Link href="/contact"       className="text-[10px] text-[#AAAAAA] hover:text-[#737373] transition-colors">Help</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VendorRegisterPage() {
  return (
    <Suspense>
      <VendorRegisterPageInner />
    </Suspense>
  );
}
