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

    try {
      // Step 1: resolve referral code → referrer UID via server route (bypasses Firestore rules)
      let referredById: string | undefined;
      const enteredCode = form.referralCode.trim().toUpperCase();
      if (enteredCode) {
        try {
          const res = await fetch(`/api/referral/lookup?code=${encodeURIComponent(enteredCode)}`);
          const { vendorId } = await res.json();
          if (vendorId) referredById = vendorId;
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

      // Step 5: link storeId (and referredById if applicable) back to the vendor profile
      await setUser(uid, { storeId, ...(referredById ? { referredById } : {}) }, 'vendor');

      toast.success('Application submitted! Pending admin approval.');
      sendEmail('admin_new_vendor', {
        storeName: form.storeName,
        vendorEmail: form.email,
        category: form.category,
      });
      router.push('/vendor');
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

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">

      {/* ── Left panel ──────────────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[44%] xl:w-1/2 flex-shrink-0 sticky top-0 h-screen flex-col overflow-hidden">
        <Image
          src="https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1200&q=80"
          alt=""
          fill
          className="object-cover grayscale"
          priority
        />
        <div className="absolute inset-0 bg-black/75" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

        <div className="relative z-10 flex flex-col justify-between h-full px-10 xl:px-14 py-10">
          <Link href="/" className="text-[13px] font-bold tracking-tighter text-white w-fit">
            KUXTOMA
          </Link>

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
          <Link href="/" className="text-[13px] font-bold tracking-tighter text-[#0A0A0A]">KUXTOMA</Link>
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
                    tab === t ? 'bg-black text-white' : 'text-[#737373] hover:text-[#0A0A0A]'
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
                      className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black file:mr-4 file:border-0 file:bg-black file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
                    />
                  </div>
                </div>

                <div className="px-6 py-5 border-t border-[#E5E5E5]">
                  <Button type="submit" loading={loading} className="w-full justify-center">
                    Submit Application
                  </Button>
                  <p className="text-[11px] text-[#737373] mt-3 leading-relaxed">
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
