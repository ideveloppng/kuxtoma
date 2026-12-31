'use client';

import { IconArrowLeft } from '../../../../../components/vendor/icons';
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
import { useSubscriptions } from '../../../../../lib/useSubscriptions';
import { signedHeaders } from '../../../../../lib/signedHeaders';
import BackButton from '../../../../../components/vendor/BackButton';
import Button from '../../../../../components/Button';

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
      className="flex items-center gap-1 rounded-full border border-hairline px-2.5 py-1 text-muted transition-colors hover:border-ink hover:text-ink"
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
      <span className="field-label">{copied ? 'Copied' : 'Copy'}</span>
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
  const subscriptionsOn = useSubscriptions();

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
                headers: await signedHeaders(),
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
                toast.error(`${body.error ?? 'We could not confirm your payment.'} Do not pay again. Send support this reference: ${response.reference}`, { duration: 20000 });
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
              toast.error(`We could not confirm your payment. Do not pay again. Send support this reference: ${response.reference}`, { duration: 20000 });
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
        <p className="text-sm text-muted">Invalid plan.</p>
        <BackButton label="Back to Plans" href="/vendor/plan" />
      </div>
    );
  }

  if (loading || subscriptionsOn === null) {
    return <div className="text-sm text-muted">Loading...</div>;
  }

  // A payment made just before the switch still shows its result below
  if (!subscriptionsOn && !submitted) {
    return (
      <div className="max-w-lg space-y-4">
        <p className="text-sm text-muted">Everything is free right now, so there is no plan to buy.</p>
        <BackButton label="Back" href="/vendor/plan" />
      </div>
    );
  }

  if (submitted) {
    const isPaysack = method === 'paystack' || redeemingCredit === false;
    return (
      <div className="max-w-lg space-y-6">
        <div className="space-y-4 rounded-ui border border-hairline bg-page px-8 py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <div>
            <p className="text-lg font-medium tracking-tight text-ink">
              {isPaysack ? 'Plan Activated' : 'Request Submitted'}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {isPaysack
                ? `Your ${plan.name} plan is now active. Enjoy your new features!`
                : `Your upgrade request to the ${plan.name} plan is under review. We will activate your plan within 24 hours of confirming payment.`}
            </p>
          </div>
          <Link href="/vendor/plan" className="btn btn-primary btn-md">
            <span className="btn-label">Back to Plans</span>
          </Link>
        </div>
      </div>
    );
  }

  const hasBankConfig = config?.bankTransferEnabled && config.bankName && config.bankAccountNumber;

  return (
    <div className="kd-checkout">
      <div>
        <Link href="/vendor/plan" className="kd-crumb"><IconArrowLeft size={18} /> Plans</Link>
        <h1 className="kd-title">Upgrade to {plan.name}</h1>
      </div>

      {/* Plan summary */}
      <div className="kd-buying">
        <div>
          <p className="field-label mb-1">Upgrading to</p>
          <p className="text-xl font-medium tracking-tight">{plan.name} Plan</p>
          <p>{periodDisplayName(billingPeriodId)}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-medium tracking-tight tnum">
            {pricing ? formatNaira(pricing.perMonth) : ''}
          </p>
          <p className="text-sm text-muted">{pricing?.period.billedSuffix}</p>
          {pricing && billingPeriodId !== 'monthly' && (
            <p className="mt-0.5 text-[0.8125rem] tnum text-muted">
              {formatNaira(pricing.total)} {totalBilledLabel(billingPeriodId)}
            </p>
          )}
        </div>
      </div>

      {/* Commission balance option */}
      {baseAmountNGN > 0 && referralBalance > 0 && (
        <div className={`space-y-3 rounded-ui border px-5 py-5 ${referralBalance >= baseAmountNGN ? 'border-success/60 bg-success/10' : 'border-hairline bg-page'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="field-label text-ink">Referral Commission Balance</p>
              <p className="mt-0.5 text-sm font-medium tnum text-success-strong">
                {new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(referralBalance)}
              </p>
            </div>
            {referralBalance >= baseAmountNGN ? (
              <button
                type="button"
                onClick={handleRedeemCredit}
                disabled={redeemingCredit}
                className="flex items-center gap-2 rounded-full bg-success-strong px-4 py-2.5 text-[0.8125rem] font-medium text-page transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {redeemingCredit && <span className="h-3 w-3 animate-spin rounded-full border-2 border-page border-t-transparent" />}
                Use Commission
              </button>
            ) : (
              <p className="text-right text-[0.8125rem] text-muted">
                Need {new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(baseAmountNGN - referralBalance)} more
              </p>
            )}
          </div>
          {referralBalance >= baseAmountNGN && (
            <p className="text-[0.8125rem] leading-relaxed text-success-strong">
              Your commission balance covers this plan. Click <strong className="font-medium">Use Commission</strong> to upgrade instantly with no payment needed.
            </p>
          )}
        </div>
      )}

      {/* Payment method tabs — only show if both options exist */}
      {paystackAvailable && hasBankConfig && (
        <div role="tablist" aria-label="Payment method" className="ui-round flex w-full gap-2">
          {(['paystack', 'bank_transfer'] as PaymentMethod[]).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={method === m}
              onClick={() => setMethod(m)}
              className={`flex-1 rounded-full border py-2.5 text-[0.8125rem] font-medium transition-colors ${
                method === m
                  ? 'border-ink bg-ink text-page'
                  : 'border-hairline bg-page text-muted hover:border-ink hover:text-ink'
              }`}
            >
              {m === 'paystack' ? 'Pay with Card' : 'Bank Transfer'}
            </button>
          ))}
        </div>
      )}

      {/* No payment configured */}
      {!paystackAvailable && !hasBankConfig && (
        <div className="rounded-ui border border-warning/60 bg-warning/10 px-5 py-4">
          <p className="mb-1 text-sm font-medium text-warning-strong">Payment not yet configured</p>
          <p className="text-[0.8125rem] text-warning-strong">
            The platform admin hasn&apos;t set up payment methods yet. Please contact support to proceed.
          </p>
        </div>
      )}

      {/* Paystack */}
      {method === 'paystack' && paystackAvailable && (
        <div className="rounded-ui border border-hairline bg-page">
          <div className="border-b border-hairline px-6 py-5">
            <p className="field-label text-ink">Online Payment</p>
            <p className="mt-0.5 text-[0.8125rem] text-muted">
              Pay securely with your debit card, credit card, or bank account via Paystack.
              Your plan activates instantly after payment.
            </p>
          </div>
          <div className="px-6 py-6 space-y-4">
            {/* Price row */}
            <div className="flex items-center justify-between text-sm">
              <div>
                <span className="text-muted">{plan.name} Plan</span>
                <p className="text-[0.75rem] text-muted">{periodDisplayName(billingPeriodId)}</p>
              </div>
              <div className="text-right">
                {appliedPromo && finalAmountNGN < baseAmountNGN ? (
                  <div>
                    <span className="mr-2 text-muted line-through tnum">{formatNaira(baseAmountNGN)}</span>
                    <span className="font-medium tnum text-ink">{formatNaira(finalAmountNGN)}</span>
                  </div>
                ) : (
                  <div>
                    <span className="font-medium tnum text-ink">{formatNaira(baseAmountNGN)}</span>
                    {billingPeriodId !== 'monthly' && pricing && (
                      <p className="text-[0.8125rem] tnum text-muted">{formatNaira(pricing.perMonth)} / mo</p>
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
                  className="flex-1 rounded-ui border border-hairline bg-soft px-3 py-2.5 font-mono text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={promoApplying || !promoInput.trim()}
                  className="rounded-ui border border-hairline px-4 py-2.5 text-[0.8125rem] font-medium text-muted transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {promoApplying ? '...' : 'Apply'}
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-ui border border-success/30 bg-success/10 px-4 py-2.5">
                <div>
                  <p className="field-label text-success-strong">{appliedPromo.code}</p>
                  {appliedPromo.description && <p className="text-[0.8125rem] text-success-strong">{appliedPromo.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => { setAppliedPromo(null); setPromoInput(''); }}
                  className="field-label text-success-strong transition-colors hover:text-danger-strong"
                >
                  Remove
                </button>
              </div>
            )}

            <Button type="button" onClick={handlePaystack} loading={submitting} className="w-full">
              {submitting ? 'Processing' : `Pay ₦${finalAmountNGN.toLocaleString('en-NG')}`}
            </Button>
            <p className="text-center text-[0.75rem] text-muted">
              Secured by Paystack, your plan activates immediately
            </p>
          </div>
        </div>
      )}

      {/* Bank transfer */}
      {method === 'bank_transfer' && hasBankConfig && (
        <form onSubmit={handleBankSubmit} className="space-y-5">
          <div className="rounded-ui border border-hairline bg-page">
            <div className="border-b border-hairline px-6 py-4">
              <p className="field-label text-ink">Bank Transfer</p>
              <p className="mt-0.5 text-[0.8125rem] text-muted">Transfer the exact amount to the account below, then upload your proof of payment.</p>
            </div>
            <div className="kd-list is-pay">
              {[
                { label: 'Bank',           value: config!.bankName,                                                              copy: false },
                { label: 'Account Number', value: config!.bankAccountNumber,                                                  copy: true  },
                { label: 'Account Name',   value: config!.bankAccountName,                                                    copy: false },
                { label: 'Amount',         value: pricing ? `${formatNaira(pricing.total)} (${periodDisplayName(billingPeriodId)})` : '', copy: true  },
                { label: 'Reference',      value: `${store?.slug}-${planId}-${billingPeriodId}`,                              copy: true  },
              ].map(({ label, value, copy }) => (
                <div key={label} className="flex items-center justify-between gap-4">
                  <p className="field-label w-32 flex-shrink-0">{label}</p>
                  <div className="flex items-center gap-2">
                    <p className="font-mono text-sm font-medium text-ink">{value}</p>
                    {copy && <CopyButton value={value} />}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-ui border border-hairline bg-page">
            <div className="border-b border-hairline px-6 py-4">
              <p className="field-label text-ink">Payment Proof</p>
              <p className="mt-0.5 text-[0.8125rem] text-muted">Upload a screenshot or photo of your transfer receipt.</p>
            </div>
            <div className="px-6 py-5 space-y-4">
              {proofPreview && (
                <div className="relative w-full max-w-xs overflow-hidden rounded-ui border border-hairline" style={{ aspectRatio: '4/3' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={proofPreview} alt="Proof preview" className="h-full w-full object-cover" />
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 rounded-ui border border-dashed border-field bg-soft px-5 py-3 text-[0.8125rem] font-medium text-muted transition-all hover:border-ink hover:bg-page hover:text-ink"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                {proofFile ? 'Change File' : 'Upload Receipt'}
              </button>
              {proofFile && <p className="text-[0.8125rem] text-muted">{proofFile.name}</p>}
            </div>
          </div>

          <Button type="submit" disabled={!proofFile} loading={submitting} className="w-full">
            Submit Upgrade Request
          </Button>

          <p className="text-center text-[0.75rem] leading-relaxed text-muted">
            Your plan will be activated within 24 hours after payment is confirmed by our team.
          </p>
        </form>
      )}
    </div>
  );
}
