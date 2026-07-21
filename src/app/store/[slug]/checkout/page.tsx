'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useCart, useStore } from '../layout';
import { useAuth } from '../../../../context/AuthContext';
import { createOrderAtomic, getUser, validateDiscountCode, incrementDiscountCodeUsage } from '../../../../lib/firestore';
import { sendEmail } from '../../../../lib/sendEmail';
import type { ShippingAddress, PaymentMethod, DeliveryZone } from '../../../../lib/types';
import { Input } from '../../../../components/Input';
import Button from '../../../../components/Button';
import CopyButton from '../../../../components/CopyButton';
import { formatCurrency } from '../../../../lib/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../../config/firebase';
import toast from 'react-hot-toast';
import Link from 'next/link';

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

type Step = 'shipping' | 'payment' | 'confirm';

const emptyAddress: ShippingAddress = {
  fullName: '', address: '', city: '', state: '', postalCode: '', country: 'Nigeria', phone: '',
};

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue',
  'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT',
  'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi',
  'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo',
  'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];

export default function CheckoutPage() {
  const params = useParams();
  const slug = params.slug as string;
  const { store } = useStore();
  const { items, total, clearCart } = useCart();
  const { user, profile } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<Step>('shipping');
  const [guestEmail, setGuestEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState<ShippingAddress>(emptyAddress);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [confirmedTotal, setConfirmedTotal] = useState(0);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [addressLoaded, setAddressLoaded]   = useState(false);
  const [selectedState, setSelectedState]   = useState('');
  const [discountInput, setDiscountInput]   = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{
    codeId: string; code: string; type: 'percentage' | 'fixed'; value: number; amount: number;
  } | null>(null);
  const [applyingCode, setApplyingCode] = useState(false);
  const paystackScriptLoaded = useRef(false);
  const orderInProgress = useRef(false); // sync guard — prevents double-submit even before React re-renders

  // Load Paystack inline script once
  useEffect(() => {
    if (paystackScriptLoaded.current || document.querySelector('script[src*="paystack"]')) {
      paystackScriptLoaded.current = true;
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://js.paystack.co/v1/inline.js';
    script.onload = () => { paystackScriptLoaded.current = true; };
    document.head.appendChild(script);
  }, []);

  // Pre-fill shipping address from saved customer profile
  useEffect(() => {
    if (!user || addressLoaded) return;
    getUser(user.uid).then((p) => {
      if (!p) return;
      setShippingAddress((prev) => ({
        ...prev,
        fullName: p.displayName ?? prev.fullName,
        phone:    p.phone       ?? prev.phone,
        address:  p.savedAddress ?? prev.address,
      }));
      setAddressLoaded(true);
    }).catch(() => {});
  }, [user, addressLoaded]);

  // ── Delivery fee calculation ──────────────────────────────────────────────
  function getDeliveryFee(state: string, city?: string): number | null {
    if (!store) return null;
    const zones: DeliveryZone[] = store.deliveryZones ?? [];
    // Free delivery threshold
    if (store.freeDeliveryAbove && total >= store.freeDeliveryAbove) return 0;
    if (state) {
      const stateLower = state.toLowerCase();
      const cityLower  = (city ?? '').trim().toLowerCase();
      // 1. Area-level match (intra-state): zone has areas AND state matches AND city matches an area
      if (cityLower) {
        const areaMatch = zones.find(
          (z) => (z.areas ?? []).length > 0
            && z.states.map((s) => s.toLowerCase()).includes(stateLower)
            && z.areas!.some((a) => a.toLowerCase() === cityLower || cityLower.includes(a.toLowerCase()) || a.toLowerCase().includes(cityLower))
        );
        if (areaMatch) return areaMatch.fee;
      }
      // 2. State-level match
      const stateMatch = zones.find(
        (z) => (!z.areas || z.areas.length === 0)
          && z.states.map((s) => s.toLowerCase()).includes(stateLower)
      );
      if (stateMatch) return stateMatch.fee;
    }
    // Default fee
    if (store.defaultDeliveryFee !== undefined) return store.defaultDeliveryFee;
    return null; // no zones configured
  }

  const deliveryFee = getDeliveryFee(selectedState, shippingAddress.city);
  const shippingFee = deliveryFee ?? 0;
  const discountAmount = appliedDiscount?.amount ?? 0;
  const orderTotal  = Math.max(0, total + shippingFee - discountAmount);
  const hasDeliveryZones = (store?.deliveryZones ?? []).length > 0 || store?.defaultDeliveryFee !== undefined;
  // Area zones exist for the selected state — prompt customer to enter city for accurate fee
  const hasAreaZonesForState = selectedState
    ? (store?.deliveryZones ?? []).some(
        (z) => (z.areas ?? []).length > 0
          && z.states.map((s) => s.toLowerCase()).includes(selectedState.toLowerCase())
      )
    : false;

  async function applyDiscountCode() {
    if (!store || !discountInput.trim()) return;
    setApplyingCode(true);
    try {
      const { id, ...rest } = await validateDiscountCode(store.id, discountInput, total);
      setAppliedDiscount({ codeId: id, ...rest });
      toast.success(`Code "${rest.code}" applied — ${rest.type === 'percentage' ? rest.value + '% off' : '₦' + rest.amount.toLocaleString('en-NG') + ' off'}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setApplyingCode(false);
    }
  }

  function setAddr(field: keyof ShippingAddress, value: string) {
    setShippingAddress((p) => ({ ...p, [field]: value }));
  }

  function validateShipping() {
    if (!user && !guestEmail.trim()) return false;
    const required: Array<keyof ShippingAddress> = ['fullName', 'address', 'phone'];
    if (!required.every((f) => shippingAddress[f].trim() !== '')) return false;
    if (hasDeliveryZones && !selectedState) return false;
    return true;
  }

  async function handlePlaceOrder() {
    if (orderInProgress.current) return; // catch rapid double-clicks before React re-renders
    if (!user && !guestEmail.trim()) { toast.error('Please enter your email address'); return; }
    if (items.length === 0) { toast.error('Your cart is empty'); return; }
    if (!store) return;
    orderInProgress.current = true;
    setSubmitting(true);

    const customerEmail = user ? user.email! : guestEmail.trim();
    const customerName  = user
      ? (profile?.displayName ?? user.displayName ?? 'Customer')
      : (shippingAddress.fullName || 'Guest');
    const customerId = user ? user.uid : `guest_${crypto.randomUUID()}`;
    const emailItems  = items.map((i) => ({ name: i.name, qty: i.quantity, price: i.price }));

    // ── Bank transfer ────────────────────────────────────────────────────────
    if (paymentMethod === 'bank_transfer') {
      try {
        let receiptUrl: string | undefined;
        if (receiptFile) {
          const r = ref(storage, `receipts/${store.id}/${customerId}-${Date.now()}`);
          await uploadBytes(r, receiptFile);
          receiptUrl = await getDownloadURL(r);
        }
        const id = await createOrderAtomic({
          storeId: store.id, customerId, customerEmail, customerName,
          items: items.map((i) => ({
            productId: i.productId, productName: i.name, price: i.price, quantity: i.quantity,
            ...(i.imageUrl    !== undefined && { imageUrl:     i.imageUrl }),
            ...(i.variantId   !== undefined && { variantId:   i.variantId }),
            ...(i.variantLabel !== undefined && { variantLabel: i.variantLabel }),
          })),
          subtotal: total, shippingFee, total: orderTotal,
          ...(appliedDiscount && { discountCode: appliedDiscount.code, discountAmount: appliedDiscount.amount }),
          status: 'pending_payment', paymentMethod,
          shippingAddress: { ...shippingAddress, state: selectedState },
          ...(receiptUrl !== undefined && { receiptUrl }),
        });
        if (appliedDiscount) incrementDiscountCodeUsage(store.id, appliedDiscount.codeId).catch(() => {});
        setOrderId(id);
        setConfirmedTotal(orderTotal);
        setPaymentConfirmed(false);
        clearCart();
        setStep('confirm');
        toast.success('Order placed successfully!');
        sendEmail('order_confirmation', { customerEmail, customerName, orderId: id, storeName: store.name, storeSlug: store.slug, items: emailItems, subtotal: total, shippingFee, total: orderTotal, paymentMethod, bankName: store.bankName, bankAccount: store.bankAccountNumber, bankAccountName: store.bankAccountName });
        sendEmail('vendor_new_order', { vendorEmail: store.vendorEmail, vendorName: store.name, storeName: store.name, orderId: id, customerName, total: orderTotal, items: emailItems, paymentMethod });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to place order');
      } finally {
        orderInProgress.current = false;
        setSubmitting(false);
      }
      return;
    }

    // ── Online payment via Paystack ──────────────────────────────────────────
    const paystackKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

    if (!window.PaystackPop) {
      toast.error('Payment provider is still loading. Please wait a moment and try again.');
      orderInProgress.current = false;
      setSubmitting(false);
      return;
    }
    if (!paystackKey || !/^pk_(test|live)_[A-Za-z0-9]{10,}$/.test(paystackKey)) {
      toast.error('Online payments are not configured. Please use bank transfer or contact support.');
      orderInProgress.current = false;
      setSubmitting(false);
      return;
    }
    if (!store.plan || store.plan === 'starter') {
      toast.error('Online payments are not available for this store. Please use bank transfer.');
      setPaymentMethod('bank_transfer');
      orderInProgress.current = false;
      setSubmitting(false);
      return;
    }

    let orderId_: string;
    try {
      orderId_ = await createOrderAtomic({
        storeId: store.id, customerId, customerEmail, customerName,
        items: items.map((i) => ({
          productId: i.productId, productName: i.name, price: i.price, quantity: i.quantity,
          ...(i.imageUrl     !== undefined && { imageUrl:     i.imageUrl }),
          ...(i.variantId    !== undefined && { variantId:   i.variantId }),
          ...(i.variantLabel !== undefined && { variantLabel: i.variantLabel }),
        })),
        ...(appliedDiscount && { discountCode: appliedDiscount.code, discountAmount: appliedDiscount.amount }),
        subtotal: total, shippingFee, total: orderTotal,
        status: 'pending_payment', paymentMethod: 'online',
        shippingAddress: { ...shippingAddress, state: selectedState },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create order. Please try again.');
      orderInProgress.current = false;
      setSubmitting(false);
      return;
    }

    // Capture closure values — these are referenced inside Paystack callbacks
    const capturedStore      = store;
    const capturedOrderTotal = orderTotal;

    try {
      window.PaystackPop.setup({
        key:      paystackKey,
        email:    customerEmail,
        amount:   Math.round(capturedOrderTotal * 100), // kobo
        currency: 'NGN',
        ref:      orderId_,
        ...(capturedStore.paystackSubaccountCode
          ? { subaccount: capturedStore.paystackSubaccountCode, bearer: 'subaccount' }
          : {}),
        metadata: { orderId: orderId_, customerName, storeId: capturedStore.id },

        callback: (response) => {
          (async () => {
            try {
              const res = await fetch('/api/paystack/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reference: response.reference, orderId: orderId_, storeId: capturedStore.id }),
              });
              if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                toast.error(body.error ?? 'Payment verification failed. Contact support.');
                setSubmitting(false);
                return;
              }
              if (appliedDiscount) incrementDiscountCodeUsage(capturedStore.id, appliedDiscount.codeId).catch(() => {});
              setOrderId(orderId_);
              setConfirmedTotal(capturedOrderTotal);
              setPaymentConfirmed(true);
              clearCart();
              setStep('confirm');
              toast.success('Payment successful! Order confirmed.');
              sendEmail('order_confirmation', { customerEmail, customerName, orderId: orderId_, storeName: capturedStore.name, storeSlug: capturedStore.slug, items: emailItems, subtotal: total, shippingFee, total: capturedOrderTotal, paymentMethod: 'online' });
              sendEmail('vendor_new_order', { vendorEmail: capturedStore.vendorEmail, vendorName: capturedStore.name, storeName: capturedStore.name, orderId: orderId_, customerName, total: capturedOrderTotal, items: emailItems, paymentMethod: 'online' });
            } catch {
              toast.error('Payment verification failed. Contact support.');
            } finally {
              orderInProgress.current = false;
              setSubmitting(false);
            }
          })();
        },

        onClose: () => {
          toast('Payment cancelled. Your order has not been placed.', { icon: '⚠️' });
          orderInProgress.current = false;
          setSubmitting(false);
        },
      }).openIframe();
    } catch (err) {
      console.error('[Paystack openIframe]', err);
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(msg || 'Could not open payment window. Please try again.');
      orderInProgress.current = false;
      setSubmitting(false);
    }
  }

  if (items.length === 0 && step !== 'confirm') {
    return (
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-16 text-center">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-4">Checkout</p>
        <p className="text-sm text-[#737373] mb-6">Your cart is empty.</p>
        <Link
          href={`/${slug}`}
          className="bg-black text-white px-7 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  if (step === 'confirm') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-8 text-center border-b border-[#E5E5E5]">
            <div className="w-12 h-12 bg-accent flex items-center justify-center mx-auto mb-4">
              <span className="text-white text-xl">✓</span>
            </div>
            <h2 className="text-xl font-bold tracking-tighter text-[#0A0A0A] mb-1">Order Placed</h2>
            <p className="text-sm text-[#737373]">Thank you for your order!</p>
          </div>
          <div className="px-6 py-6 space-y-3">
            <div className="flex justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Order ID</p>
              <p className="text-[11px] font-mono text-[#0A0A0A]">{orderId?.slice(0, 12)}...</p>
            </div>
            <div className="flex justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Total</p>
              <p className="text-sm font-bold">{formatCurrency(confirmedTotal)}</p>
            </div>
            <div className="flex justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Payment</p>
              <p className="text-sm">{paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online'}</p>
            </div>
          </div>
          {paymentConfirmed ? (
            <div className="px-6 py-4 border-t border-[#E5E5E5] bg-green-50">
              <p className="text-[10px] font-bold uppercase tracking-widest text-green-700 mb-1">
                Payment Confirmed
              </p>
              <p className="text-sm text-green-800">
                Your payment of {formatCurrency(confirmedTotal)} was received. The vendor will process your order shortly.
              </p>
            </div>
          ) : paymentMethod === 'bank_transfer' ? (
            <div className="px-6 py-4 border-t border-[#E5E5E5] bg-amber-50">
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700 mb-1">
                Next Step: Complete Payment
              </p>
              <p className="text-sm text-amber-800">
                Transfer {formatCurrency(confirmedTotal)} to{' '}
                <strong>{store?.bankName}</strong> — {store?.bankAccountNumber} ({store?.bankAccountName}).
                Your order will be processed once the vendor confirms receipt.
              </p>
            </div>
          ) : null}
          <div className="px-6 py-5 border-t border-[#E5E5E5] flex gap-3">
            <Link
              href={user ? `/${slug}/orders` : `/${slug}/track?orderId=${orderId}`}
              className="flex-1 bg-black text-white py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors text-center"
            >
              {user ? 'View My Orders' : 'Track Order'}
            </Link>
            <Link
              href={`/${slug}`}
              className="flex-1 border border-[#E5E5E5] text-[#0A0A0A] py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:border-black transition-colors text-center"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const stepIndex = ['shipping', 'payment'].indexOf(step);

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-8">
      {/* Step indicator */}
      <div className="flex items-center gap-0 border border-[#E5E5E5] bg-white w-fit mb-8">
        {['Shipping', 'Payment'].map((label, i) => (
          <div
            key={label}
            className={`px-6 py-2.5 text-[10px] font-bold uppercase tracking-widest border-r border-[#E5E5E5] last:border-r-0 ${
              i === stepIndex ? 'bg-accent text-white' : 'text-[#737373]'
            }`}
          >
            {i + 1}. {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-2">
          {step === 'shipping' && (
            <div className="border border-[#E5E5E5] bg-white">
              <div className="px-6 py-5 border-b border-[#E5E5E5]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Shipping Address</p>
              </div>
              <div className="px-6 py-5 space-y-4">
                {!user && (
                  <Input
                    label="Email Address" required type="email"
                    placeholder="you@example.com"
                    hint="Your order confirmation will be sent here."
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                  />
                )}
                <Input
                  label="Full Name" required
                  placeholder="Jane Doe"
                  value={shippingAddress.fullName}
                  onChange={(e) => setAddr('fullName', e.target.value)}
                />
                <Input
                  label="Delivery Address" required
                  placeholder="e.g. 15 Allen Avenue, Ikeja"
                  value={shippingAddress.address}
                  onChange={(e) => setAddr('address', e.target.value)}
                />
                <Input
                  label="City / Area / LGA"
                  placeholder="e.g. Wuse, Maitama, Victoria Island"
                  hint={hasAreaZonesForState ? 'Enter your area for accurate delivery fee.' : undefined}
                  value={shippingAddress.city}
                  onChange={(e) => setAddr('city', e.target.value)}
                />

                {/* State selector — always shown; required when zones are configured */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                    State {hasDeliveryZones ? '' : '(optional)'}
                  </label>
                  <select
                    value={selectedState}
                    onChange={(e) => setSelectedState(e.target.value)}
                    className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                  >
                    <option value="">Select your state</option>
                    {NIGERIAN_STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  {/* Live delivery fee preview */}
                  {selectedState && (
                    <div className="flex items-center justify-between border border-[#E5E5E5] bg-[#F9F9F9] px-4 py-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
                        Delivery to {selectedState}
                      </p>
                      {deliveryFee === null ? (
                        <p className="text-[11px] text-[#737373]">Contact vendor</p>
                      ) : deliveryFee === 0 ? (
                        <p className="text-[11px] font-bold text-green-600 uppercase tracking-widest">Free</p>
                      ) : (
                        <p className="text-[11px] font-bold text-[#0A0A0A]">{formatCurrency(deliveryFee)}</p>
                      )}
                    </div>
                  )}
                </div>

                <Input
                  label="Phone Number" required type="tel"
                  placeholder="+234..."
                  value={shippingAddress.phone}
                  onChange={(e) => setAddr('phone', e.target.value)}
                />
              </div>
              <div className="px-6 py-5 border-t border-[#E5E5E5]">
                <Button
                  onClick={() => {
                    if (!validateShipping()) { toast.error('Please fill in all required fields'); return; }
                    setStep('payment');
                  }}
                  className="w-full justify-center"
                >
                  Continue to Payment
                </Button>
              </div>
            </div>
          )}

          {step === 'payment' && (
            <div className="border border-[#E5E5E5] bg-white overflow-hidden">
              <div className="px-4 sm:px-6 py-4 border-b border-[#E5E5E5]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Payment Method</p>
              </div>

              {/* Discount code */}
              <div className="px-4 sm:px-6 py-4 border-b border-[#E5E5E5]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-3">Discount Code</p>
                {appliedDiscount ? (
                  <div className="flex items-center justify-between bg-green-50 border border-green-200 px-4 py-3">
                    <div>
                      <p className="text-sm font-bold text-green-800 font-mono">{appliedDiscount.code}</p>
                      <p className="text-[11px] text-green-700">
                        {appliedDiscount.type === 'percentage' ? `${appliedDiscount.value}% off` : `₦${appliedDiscount.amount.toLocaleString('en-NG')} off`} applied
                      </p>
                    </div>
                    <button
                      onClick={() => { setAppliedDiscount(null); setDiscountInput(''); }}
                      className="text-[10px] font-bold uppercase tracking-widest text-green-700 hover:text-green-900"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Enter code"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === 'Enter' && applyDiscountCode()}
                      className="flex-1 border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] font-mono uppercase focus:outline-none focus:border-black"
                    />
                    <button
                      onClick={applyDiscountCode}
                      disabled={!discountInput.trim() || applyingCode}
                      className="px-4 py-2.5 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {applyingCode && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                      Apply
                    </button>
                  </div>
                )}
              </div>

              <div className="px-4 sm:px-6 py-4 space-y-3">
                {/* Bank Transfer option */}
                {store?.enableBankTransfer && (
                  <label className={`flex items-start gap-3 p-4 border cursor-pointer transition-colors ${paymentMethod === 'bank_transfer' ? 'border-black' : 'border-[#E5E5E5] hover:border-black'}`}>
                    <input
                      type="radio" name="payment" value="bank_transfer"
                      checked={paymentMethod === 'bank_transfer'}
                      onChange={() => setPaymentMethod('bank_transfer')}
                      className="mt-1 accent-black flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#0A0A0A]">Bank Transfer</p>
                      <p className="text-[11px] text-[#737373] mt-0.5 leading-relaxed">
                        Transfer directly to the vendor. Upload your receipt after payment.
                      </p>

                      {/* Transfer details — only when selected */}
                      {paymentMethod === 'bank_transfer' && (
                        <div className="mt-4 space-y-3">

                          {/* Structured bank details card */}
                          {store.bankAccountNumber && (
                            <div className="bg-[#F9F9F9] border border-[#E5E5E5] divide-y divide-[#E5E5E5]">
                              <div className="px-4 py-2.5">
                                <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">Transfer To</p>
                              </div>

                              {/* Bank */}
                              <div className="px-4 py-3">
                                <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Bank</p>
                                <p className="text-sm font-bold text-[#0A0A0A]">{store.bankName}</p>
                              </div>

                              {/* Account number + copy */}
                              <div className="px-4 py-3">
                                <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1.5">Account Number</p>
                                <div className="flex items-center gap-2 min-w-0">
                                  <p className="text-base font-mono font-bold text-[#0A0A0A] tracking-wider flex-1 min-w-0 truncate">
                                    {store.bankAccountNumber}
                                  </p>
                                  <CopyButton text={store.bankAccountNumber} />
                                </div>
                              </div>

                              {/* Account name */}
                              <div className="px-4 py-3">
                                <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1">Account Name</p>
                                <p className="text-sm text-[#0A0A0A]">{store.bankAccountName}</p>
                              </div>

                              {/* Amount */}
                              <div className="px-4 py-3 bg-white">
                                <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA] mb-1.5">Amount to Transfer</p>
                                <div className="flex items-center gap-2">
                                  <p className="text-lg font-bold tracking-tighter text-[#0A0A0A]">{formatCurrency(orderTotal)}</p>
                                  <CopyButton text={String(orderTotal)} />
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Receipt upload */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                              Upload Receipt <span className="text-[#737373] normal-case font-normal tracking-normal">(optional)</span>
                            </label>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                              className="w-full border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-accent file:mr-3 file:border-0 file:bg-accent file:text-white file:text-[9px] file:font-bold file:uppercase file:tracking-widest file:px-2.5 file:py-1"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </label>
                )}

                {/* Online payment option — hidden for starter/free plan vendors */}
                {store?.enableOnlinePayments && store.plan && store.plan !== 'starter' && (
                  <label className={`flex items-start gap-3 p-4 border cursor-pointer transition-colors ${paymentMethod === 'online' ? 'border-black' : 'border-[#E5E5E5] hover:border-black'}`}>
                    <input
                      type="radio" name="payment" value="online"
                      checked={paymentMethod === 'online'}
                      onChange={() => setPaymentMethod('online')}
                      className="mt-1 accent-black flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0A0A0A]">Pay Online</p>
                      <p className="text-[11px] text-[#737373] mt-0.5 leading-relaxed">
                        Pay securely via Paystack or Stripe. You will be redirected to complete payment.
                      </p>
                    </div>
                  </label>
                )}
              </div>

              {/* Action row */}
              <div className="px-4 sm:px-6 py-4 border-t border-[#E5E5E5] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  onClick={() => setStep('shipping')}
                  className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors text-left sm:text-center"
                >
                  ← Back
                </button>
                <Button onClick={handlePlaceOrder} loading={submitting} className="flex-1 justify-center">
                  Place Order — {formatCurrency(orderTotal)}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Order summary */}
        <div className="border border-[#E5E5E5] bg-white h-fit">
          <div className="px-5 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Order Summary</p>
          </div>
          <div className="divide-y divide-[#E5E5E5]">
            {items.map((item) => (
              <div key={item.productId} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm text-[#0A0A0A]">{item.name}</p>
                  <p className="text-[11px] text-[#737373]">Qty: {item.quantity}</p>
                </div>
                <p className="text-sm font-bold">{formatCurrency(item.price * item.quantity)}</p>
              </div>
            ))}
          </div>
          <div className="px-5 py-4 border-t border-[#E5E5E5] space-y-2">
            <div className="flex justify-between">
              <p className="text-[11px] text-[#737373]">Subtotal</p>
              <p className="text-sm">{formatCurrency(total)}</p>
            </div>
            {appliedDiscount && (
              <div className="flex justify-between text-green-700">
                <p className="text-[11px] font-mono">{appliedDiscount.code}</p>
                <p className="text-sm font-bold">− {formatCurrency(appliedDiscount.amount)}</p>
              </div>
            )}
            <div className="flex justify-between">
              <div>
                <p className="text-[11px] text-[#737373]">Delivery</p>
                {selectedState && <p className="text-[10px] text-[#AAAAAA]">to {selectedState}</p>}
              </div>
              {deliveryFee === null ? (
                <p className="text-[11px] text-[#737373]">TBD</p>
              ) : deliveryFee === 0 ? (
                <p className="text-[11px] font-bold text-green-600">Free</p>
              ) : (
                <p className="text-sm">{formatCurrency(deliveryFee)}</p>
              )}
            </div>
            <div className="flex justify-between border-t border-[#E5E5E5] pt-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Total</p>
              <p className="text-sm font-bold">{formatCurrency(orderTotal)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
