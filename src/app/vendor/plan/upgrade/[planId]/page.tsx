'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../../../../context/AuthContext';
import {
  getStoreByVendorId,
  getPlatformPaymentConfig,
  createSubscriptionRequest,
  validatePlanPromo,
  applyPromoDiscount,
  getUser,
} from '../../../../../lib/firestore';
import type { Store, PlatformPaymentConfig, PlanPromo } from '../../../../../lib/types';
import { BILLING_PERIODS, type BillingPeriodId, calcPrice, formatNaira, totalBilledLabel, periodDisplayName } from '../../../../../lib/billingPeriods';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../../../config/firebase';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { sendEmail } from '../../../../../lib/sendEmail';

// Paystack inline popup global type
declare global {
  interface Window {
    PaystackPop: {
      setup: (config: {
        key: string; email: string; amount: number; currency: string; ref: string;
        metadata?: Record<string, unknown>;
        callback: (response: { reference: string }) => void;
        onClose: () => void;
      }) => { openIframe: () => void };
    };
  }
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label="Copy"
      className="flex items-center gap-1 px-2 py-1 border border-[#E5E5E5] hover:border-black text-[#737373] hover:text-[#0A0A0A] transition-colors"
    >
      {copied ? (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
      ) : (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
        </svg>
      )}
      <span className="text-[9px] font-bold uppercase tracking-widest">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

const PLAN_META: Record<string, { name: string; baseMonthly: number }> = {
  growth:   { name: 'Growth',   baseMonthly: 8999  },
  premium:  { name: 'Premium',  baseMonthly: 15999 },
};

type PaymentMethod = 'paystack' | 'bank_transfer';

export default function VendorUpgradePage() {
  const params       = useParams();
  const planId       = params.planId as string;
  const router       = useRouter();
  const searchParams = useSearchParams();
  const { user }     = useAuth();

  const rawPeriod    = searchParams.get('period') as BillingPeriodId | null;
  const billingPeriodId: BillingPeriodId = BILLING_PERIODS.some(p => p.id === rawPeriod) ? rawPeriod! : 'monthly';

  const [store, setStore]           = useState<Store | null>(null);
  const [config, setConfig]         = useState<PlatformPaymentConfig | null>(null);
  const [referralBalance, setReferralBalance] = useState(0);
  const [redeemingCredit, setRedeemingCredit] = useState(false);
  const [loading, setLoading]       = useState(true);

  // Payment method tab
  const [method, setMethod] = useState<PaymentMethod>('paystack');

  // Bank transfer state
  const [proofFile, setProofFile]       = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [submitting, setSubmitting]     = useState(false);
  const [submitted, setSubmitted]       = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Promo code
  const [promoInput,     setPromoInput]     = useState('');
  const [promoApplying,  setPromoApplying]  = useState(false);
  const [appliedPromo,   setAppliedPromo]   = useState<PlanPromo | null>(null);

  // Paystack script
  const paystackLoaded = useRef(false);

  const plan = PLAN_META[planId];
  const pricing = plan ? calcPrice(plan.baseMonthly, billingPeriodId) : null;
  const baseAmountNGN = pricing?.total ?? 0;
  const paystackKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;
  const paystackAvailable = !!paystackKey && /^pk_(test|live)_[A-Za-z0-9]{10,}$/.test(paystackKey) && baseAmountNGN > 0;

  useEffect(() => {
    if (!user) return;
    Promise.all([
      getStoreByVendorId(user.uid),
      getPlatformPaymentConfig(),
      getUser(user.uid),
    ]).then(([s, c, profile]) => {
      setStore(s);
      setConfig(c);
      setReferralBalance(profile?.referralBalance ?? 0);
      setLoading(false);
    });
  }, [user]);

  // Load Paystack inline script
  useEffect(() => {
    if (!paystackAvailable || paystackLoaded.current || document.querySelector('script[src*="paystack"]')) {
      paystackLoaded.current = true;
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://js.paystack.co/v1/inline.js';
    script.onload = () => { paystackLoaded.current = true; };
    document.head.appendChild(script);
  }, [paystackAvailable]);

  // Default to bank transfer if Paystack is not available
  useEffect(() => {
    if (!paystackAvailable) setMethod('bank_transfer');
  }, [paystackAvailable]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setProofFile(file);
    if (proofPreview) URL.revokeObjectURL(proofPreview);
    setProofPreview(file ? URL.createObjectURL(file) : null);
  }

  const finalAmountNGN = appliedPromo && plan
    ? applyPromoDiscount(baseAmountNGN, appliedPromo)
    : baseAmountNGN;

  async function handleApplyPromo() {
    const code = promoInput.trim();
    if (!code) { toast.error('Enter a promo code'); return; }
    setPromoApplying(true);
    try {
      const promo = await validatePlanPromo(code, planId);
      if (!promo) { toast.error('Invalid, expired, or inapplicable promo code'); return; }
      setAppliedPromo(promo);
      toast.success(`Promo applied: ${promo.type === 'percentage' ? `${promo.value}% off` : `₦${promo.value.toLocaleString()} off`}`);
    } catch {
      toast.error('Failed to validate code. Please try again.');
    } finally {
      setPromoApplying(false);
    }
  }

  // ── Paystack checkout ───────────────────────────────────────────────────────
  function handlePaystack() {
    if (!store || !user || !plan) return;

    if (!window.PaystackPop) {
      toast.error('Payment provider is still loading. Please wait a moment and try again.');
      return;
    }
    if (!paystackKey) {
      toast.error('Online payments are not configured.');
      return;
    }

    const reference = `plan-${store.slug}-${planId}-${Date.now()}`;

    setSubmitting(true);
    try {
      window.PaystackPop.setup({
        key:      paystackKey,
        email:    store.vendorEmail,
        amount:   Math.round(finalAmountNGN * 100), // kobo — discounted if promo applied
        currency: 'NGN',
        ref:      reference,
        metadata: { storeId: store.id, vendorId: user.uid, planId },

        callback: (response) => {
          (async () => {
            try {
              const res = await fetch('/api/paystack/verify-plan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  reference:   response.reference,
                  storeId:     store.id,
                  vendorId:    user.uid,
                  promoCode:   appliedPromo?.code,
                  planId,
                }),
              });

              if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                toast.error(body.error ?? 'Payment verification failed. Contact support.');
                setSubmitting(false);
                return;
              }

              setSubmitted(true);
              toast.success('Payment successful! Your plan is now active.');
              sendEmail('admin_plan_upgrade', {
                storeName:     store.name,
                vendorEmail:   store.vendorEmail,
                currentPlan:   store.plan ?? 'starter',
                requestedPlan: planId,
                amount:        pricing ? `${formatNaira(pricing.total)} (${periodDisplayName(billingPeriodId)})` : '',
              });
            } catch {
              toast.error('Payment verification failed. Contact support.');
              setSubmitting(false);
            }
          })();
        },

        onClose: () => {
          toast('Payment cancelled.', { icon: '⚠️' });
          setSubmitting(false);
        },
      }).openIframe();
    } catch {
      toast.error('Failed to open payment. Please try again.');
      setSubmitting(false);
    }
  }

  // ── Redeem referral commission ──────────────────────────────────────────────
  async function handleRedeemCredit() {
    if (!store || !user || !plan) return;
    if (referralBalance < baseAmountNGN) {
      toast.error('Insufficient commission balance for this plan');
      return;
    }
    setRedeemingCredit(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/referral/redeem-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ vendorId: user.uid, storeId: store.id, planId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body.error ?? 'Failed to redeem. Please try again.');
        return;
      }
      setSubmitted(true);
      toast.success(`Plan upgraded to ${plan.name} using your commission balance!`);
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setRedeemingCredit(false);
    }
  }

  // ── Bank transfer submit ────────────────────────────────────────────────────
  async function handleBankSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!store || !user || !config) return;
    if (!proofFile) { toast.error('Please upload payment proof'); return; }

    setSubmitting(true);
    try {
      const storageRef = ref(storage, `subscriptionProofs/${store.id}/${Date.now()}-${proofFile.name}`);
      await uploadBytes(storageRef, proofFile);
      const proofUrl = await getDownloadURL(storageRef);

      await createSubscriptionRequest({
        storeId:       store.id,
        storeName:     store.name,
        vendorEmail:   store.vendorEmail,
        vendorId:      user.uid,
        currentPlan:   store.plan ?? 'starter',
        requestedPlan: planId,
        amount:        pricing ? formatNaira(pricing.total) : '',
        billingPeriod: billingPeriodId,
        paymentMethod: 'bank_transfer',
        proofUrl,
        status:        'pending',
      });

      setSubmitted(true);
      sendEmail('admin_plan_upgrade', {
        storeName:     store.name,
        vendorEmail:   store.vendorEmail,
        currentPlan:   store.plan ?? 'starter',
        requestedPlan: planId,
        amount:        pricing ? `${formatNaira(pricing.total)} (${periodDisplayName(billingPeriodId)})` : '',
      });
    } catch {
      toast.error('Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!plan) {
    return (
      <div className="max-w-lg space-y-4">
        <p className="text-sm text-[#737373]">Invalid plan.</p>
        <Link href="/vendor/plan" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A]">← Back to Plans</Link>
      </div>
    );
  }

  if (loading) {
    return <div className="text-sm text-[#737373]">Loading...</div>;
  }

  if (submitted) {
    const isPaysack = method === 'paystack' || redeemingCredit === false;
    return (
      <div className="max-w-lg space-y-6">
        <div className="border border-[#E5E5E5] bg-white px-8 py-10 text-center space-y-4">
          <div className="w-12 h-12 bg-accent flex items-center justify-center mx-auto">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight text-[#0A0A0A]">
              {isPaysack ? 'Plan Activated' : 'Request Submitted'}
            </p>
            <p className="text-sm text-[#737373] mt-1 leading-relaxed">
              {isPaysack
                ? `Your ${plan.name} plan is now active. Enjoy your new features!`
                : `Your upgrade request to the ${plan.name} plan is under review. We will activate your plan within 24 hours of confirming payment.`}
            </p>
          </div>
          <Link
            href="/vendor/plan"
            className="inline-block bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors"
          >
            Back to Plans
          </Link>
        </div>
      </div>
    );
  }

  const hasBankConfig = config?.bankTransferEnabled && config.bankName && config.bankAccountNumber;

  return (
    <div className="space-y-6 max-w-lg">
      <div className="flex items-center gap-3">
        <Link
          href="/vendor/plan"
          className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
        >
          ← Plans
        </Link>
        <span className="text-[#E5E5E5]">/</span>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Upgrade to {plan.name}</p>
      </div>

      {/* Plan summary */}
      <div className="border border-[#E5E5E5] bg-white px-6 py-5 flex items-center justify-between">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373] mb-1">Upgrading to</p>
          <p className="text-xl font-bold tracking-tight text-[#0A0A0A]">{plan.name} Plan</p>
          <p className="text-[10px] text-[#737373] mt-0.5">{periodDisplayName(billingPeriodId)}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
            {pricing ? formatNaira(pricing.perMonth) : ''}
          </p>
          <p className="text-sm text-[#737373]">{pricing?.period.billedSuffix}</p>
          {pricing && billingPeriodId !== 'monthly' && (
            <p className="text-[11px] text-[#737373] mt-0.5">
              {formatNaira(pricing.total)} {totalBilledLabel(billingPeriodId)}
            </p>
          )}
        </div>
      </div>

      {/* Commission balance option */}
      {baseAmountNGN > 0 && referralBalance > 0 && (
        <div className={`border px-5 py-5 space-y-3 ${referralBalance >= baseAmountNGN ? 'border-green-400 bg-green-50' : 'border-[#E5E5E5] bg-white'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Referral Commission Balance</p>
              <p className="text-sm font-bold text-green-700 mt-0.5">
                {new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(referralBalance)}
              </p>
            </div>
            {referralBalance >= baseAmountNGN ? (
              <button
                type="button"
                onClick={handleRedeemCredit}
                disabled={redeemingCredit}
                className="flex items-center gap-2 bg-green-700 text-white px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.18em] hover:bg-green-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {redeemingCredit && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                Use Commission
              </button>
            ) : (
              <p className="text-[11px] text-[#737373] text-right">
                Need {new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(baseAmountNGN - referralBalance)} more
              </p>
            )}
          </div>
          {referralBalance >= baseAmountNGN && (
            <p className="text-[11px] text-green-700 leading-relaxed">
              Your commission balance covers this plan. Click <strong>Use Commission</strong> to upgrade instantly with no payment needed.
            </p>
          )}
        </div>
      )}

      {/* Payment method tabs — only show if both options exist */}
      {paystackAvailable && hasBankConfig && (
        <div className="flex border border-[#E5E5E5] bg-white">
          {(['paystack', 'bank_transfer'] as PaymentMethod[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-widest transition-colors ${
                method === m
                  ? 'bg-accent text-white'
                  : 'text-[#737373] hover:text-[#0A0A0A]'
              }`}
            >
              {m === 'paystack' ? 'Pay with Card' : 'Bank Transfer'}
            </button>
          ))}
        </div>
      )}

      {/* No payment configured */}
      {!paystackAvailable && !hasBankConfig && (
        <div className="border border-amber-400 bg-amber-50 px-5 py-4">
          <p className="text-sm font-bold text-amber-700 mb-1">Payment not yet configured</p>
          <p className="text-[11px] text-amber-700">
            The platform admin hasn&apos;t set up payment methods yet. Please contact support to proceed.
          </p>
        </div>
      )}

      {/* Paystack */}
      {method === 'paystack' && paystackAvailable && (
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-5 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Online Payment</p>
            <p className="text-[11px] text-[#737373] mt-0.5">
              Pay securely with your debit card, credit card, or bank account via Paystack.
              Your plan activates instantly after payment.
            </p>
          </div>
          <div className="px-6 py-6 space-y-4">
            {/* Price row */}
            <div className="flex items-center justify-between text-sm">
              <div>
                <span className="text-[#737373]">{plan.name} Plan</span>
                <p className="text-[10px] text-[#AAAAAA]">{periodDisplayName(billingPeriodId)}</p>
              </div>
              <div className="text-right">
                {appliedPromo && finalAmountNGN < baseAmountNGN ? (
                  <div>
                    <span className="line-through text-[#AAAAAA] mr-2">{formatNaira(baseAmountNGN)}</span>
                    <span className="font-bold text-[#0A0A0A]">{formatNaira(finalAmountNGN)}</span>
                  </div>
                ) : (
                  <div>
                    <span className="font-bold text-[#0A0A0A]">{formatNaira(baseAmountNGN)}</span>
                    {billingPeriodId !== 'monthly' && pricing && (
                      <p className="text-[11px] text-[#AAAAAA]">{formatNaira(pricing.perMonth)} / mo</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Promo code */}
            {!appliedPromo ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (optional)"
                  className="flex-1 border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black font-mono"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={promoApplying || !promoInput.trim()}
                  className="px-4 py-2.5 border border-[#E5E5E5] text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:border-black hover:text-[#0A0A0A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {promoApplying ? '...' : 'Apply'}
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between bg-green-50 border border-green-200 px-4 py-2.5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-green-700">{appliedPromo.code}</p>
                  {appliedPromo.description && <p className="text-[11px] text-green-600">{appliedPromo.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => { setAppliedPromo(null); setPromoInput(''); }}
                  className="text-[10px] font-bold uppercase tracking-widest text-green-700 hover:text-red-600 transition-colors"
                >
                  Remove
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handlePaystack}
              disabled={submitting}
              className="w-full bg-black text-white py-4 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {submitting ? 'Processing...' : `Pay ₦${finalAmountNGN.toLocaleString('en-NG')}`}
            </button>
            <p className="text-[10px] text-center text-[#AAAAAA]">
              Secured by Paystack · Your plan activates immediately
            </p>
          </div>
        </div>
      )}

      {/* Bank transfer */}
      {method === 'bank_transfer' && hasBankConfig && (
        <form onSubmit={handleBankSubmit} className="space-y-5">
          <div className="border border-[#E5E5E5] bg-white">
            <div className="px-6 py-4 border-b border-[#E5E5E5]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Bank Transfer</p>
              <p className="text-[11px] text-[#737373] mt-0.5">Transfer the exact amount to the account below, then upload your proof of payment.</p>
            </div>
            <div className="px-6 py-5 space-y-3">
              {[
                { label: 'Bank',           value: config!.bankName,                                                              copy: false },
                { label: 'Account Number', value: config!.bankAccountNumber,                                                  copy: true  },
                { label: 'Account Name',   value: config!.bankAccountName,                                                    copy: false },
                { label: 'Amount',         value: pricing ? `${formatNaira(pricing.total)} (${periodDisplayName(billingPeriodId)})` : '', copy: true  },
                { label: 'Reference',      value: `${store?.slug}-${planId}-${billingPeriodId}`,                              copy: true  },
              ].map(({ label, value, copy }) => (
                <div key={label} className="flex items-center justify-between gap-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] flex-shrink-0 w-32">{label}</p>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#0A0A0A] font-mono">{value}</p>
                    {copy && <CopyButton value={value} />}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-[#E5E5E5] bg-white">
            <div className="px-6 py-4 border-b border-[#E5E5E5]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Payment Proof</p>
              <p className="text-[11px] text-[#737373] mt-0.5">Upload a screenshot or photo of your transfer receipt.</p>
            </div>
            <div className="px-6 py-5 space-y-4">
              {proofPreview && (
                <div className="relative w-full max-w-xs border border-[#E5E5E5] overflow-hidden" style={{ aspectRatio: '4/3' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={proofPreview} alt="Proof preview" className="w-full h-full object-cover" />
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 border border-dashed border-[#CCCCCC] hover:border-black bg-[#F9F9F9] hover:bg-white px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-all"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                {proofFile ? 'Change File' : 'Upload Receipt'}
              </button>
              {proofFile && <p className="text-[11px] text-[#737373]">{proofFile.name}</p>}
            </div>
          </div>

          <button
            type="submit"
            disabled={!proofFile || submitting}
            className="w-full bg-black text-white py-4 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {submitting && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            Submit Upgrade Request
          </button>

          <p className="text-[10px] text-center text-[#AAAAAA] leading-relaxed">
            Your plan will be activated within 24 hours after payment is confirmed by our team.
          </p>
        </form>
      )}
    </div>
  );
}
