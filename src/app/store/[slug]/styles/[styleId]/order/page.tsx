'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  getFashionStyleById,
  getFashionMeasurementTemplateById,
  placeCustomOrder,
  formatCurrency,
} from '../../../../../../lib/firestore';
import type { FashionStyle, FabricOption, MeasurementField, FashionMeasurementTemplate } from '../../../../../../lib/types';
import { useStore } from '../../../layout';
import { useAuth } from '../../../../../../context/AuthContext';

// Shown when the vendor hasn't configured a measurement template yet
const DEFAULT_FIELDS: MeasurementField[] = [
  { id: 'chest',    label: 'Chest / Bust',    unit: 'inches', required: true,  hint: 'Measure around the fullest part of your chest' },
  { id: 'waist',    label: 'Waist',           unit: 'inches', required: true,  hint: 'Measure around your natural waistline' },
  { id: 'hips',     label: 'Hips',            unit: 'inches', required: true,  hint: 'Measure around the fullest part of your hips' },
  { id: 'height',   label: 'Height',          unit: 'inches', required: true,  hint: undefined },
  { id: 'shoulder', label: 'Shoulder Width',  unit: 'inches', required: false, hint: 'Measure from shoulder seam to shoulder seam' },
  { id: 'sleeve',   label: 'Sleeve Length',   unit: 'inches', required: false, hint: undefined },
];

interface FormState {
  fabricId: string;
  fabricName: string;
  fabricExtra: number;
  measurements: Record<string, string>;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerNote: string;
  referenceImageUrl: string;
}

const EMPTY_FORM: FormState = {
  fabricId: '',
  fabricName: '',
  fabricExtra: 0,
  measurements: {},
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  customerNote: '',
  referenceImageUrl: '',
};

export default function CustomOrderPage() {
  const params   = useParams();
  const router   = useRouter();
  const slug     = params.slug as string;
  const styleId  = params.styleId as string;
  const { store }  = useStore();
  const { user }   = useAuth();

  const [style,    setStyle]    = useState<FashionStyle | null>(null);
  const [template, setTemplate] = useState<FashionMeasurementTemplate | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [form,     setForm]     = useState<FormState>(EMPTY_FORM);
  const [errors,   setErrors]   = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [orderId,  setOrderId]  = useState<string | null>(null);

  useEffect(() => {
    if (!store) return;
    getFashionStyleById(store.id, styleId).then(async (s) => {
      setStyle(s);
      const t = s?.measurementTemplateId
        ? await getFashionMeasurementTemplateById(store.id, s.measurementTemplateId)
        : null;
      setTemplate(t);
      if (t && t.fabrics.length === 1) {
        const f = t.fabrics[0];
        setForm((prev) => ({ ...prev, fabricId: f.id, fabricName: f.name, fabricExtra: f.priceExtra }));
      }
      setLoading(false);
    });
  }, [store, styleId]);

  // Pre-fill customer info if signed in
  useEffect(() => {
    if (user?.email) {
      setForm((prev) => ({
        ...prev,
        customerEmail: user.email ?? prev.customerEmail,
        customerName: user.displayName ?? prev.customerName,
      }));
    }
  }, [user]);

  function selectFabric(fabric: FabricOption) {
    setForm((prev) => ({
      ...prev,
      fabricId: fabric.id,
      fabricName: fabric.name,
      fabricExtra: fabric.priceExtra,
    }));
    setErrors((prev) => { const e = { ...prev }; delete e.fabric; return e; });
  }

  function setMeasurement(fieldId: string, value: string) {
    setForm((prev) => ({
      ...prev,
      measurements: { ...prev.measurements, [fieldId]: value },
    }));
    setErrors((prev) => { const e = { ...prev }; delete e[`m_${fieldId}`]; return e; });
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => { const e = { ...prev }; delete e[key as string]; return e; });
  }

  const measurementFields = template?.fields.length ? template.fields : DEFAULT_FIELDS;
  const hasFabrics = (template?.fabrics.length ?? 0) > 0;

  const validate = useCallback(() => {
    const e: Record<string, string> = {};
    if (hasFabrics && !form.fabricId) e.fabric = 'Please select a fabric';
    measurementFields.forEach((f) => {
      if (f.required && !form.measurements[f.id]?.trim()) {
        e[`m_${f.id}`] = `${f.label} is required`;
      }
    });
    if (!form.customerName.trim()) e.customerName = 'Name is required';
    if (!form.customerEmail.trim()) e.customerEmail = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.customerEmail)) e.customerEmail = 'Invalid email address';
    return e;
  }, [form, hasFabrics, measurementFields]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    if (!store || !style) return;

    const basePrice    = style.basePrice;
    const fabricExtra  = form.fabricExtra;
    const totalPrice   = basePrice + fabricExtra;
    const depositPct   = template?.depositPercent ?? 0;
    const depositAmount = depositPct > 0 ? Math.ceil(totalPrice * depositPct / 100) : 0;

    const customerId = user
      ? user.uid
      : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setSubmitting(true);
    try {
      const id = await placeCustomOrder(store.id, {
        styleId:          style.id,
        styleName:        style.name,
        styleImageUrl:    style.imageUrls[0] ?? undefined,
        fabricId:         form.fabricId,
        fabricName:       form.fabricName,
        measurements:     form.measurements,
        customerNote:     form.customerNote.trim() || undefined,
        referenceImageUrl: form.referenceImageUrl.trim() || undefined,
        customerId,
        customerName:     form.customerName.trim(),
        customerEmail:    form.customerEmail.trim().toLowerCase(),
        customerPhone:    form.customerPhone.trim() || undefined,
        basePrice,
        fabricExtra,
        totalPrice,
        depositAmount,
        depositPaid:      false,
        balancePaid:      false,
        status:           'pending',
      });
      setOrderId(id);
    } catch {
      setErrors({ submit: 'Something went wrong. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  // ── Success state ─────────────────────────────────────────────────────────────
  if (orderId) {
    const basePrice   = style?.basePrice ?? 0;
    const fabricExtra = form.fabricExtra;
    const totalPrice  = basePrice + fabricExtra;
    const depositPct  = template?.depositPercent ?? 0;
    const depositAmount = depositPct > 0 ? Math.ceil(totalPrice * depositPct / 100) : 0;
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-5">
        <div className="max-w-md w-full text-center py-20">
          <div className="w-14 h-14 bg-[#0A0A0A] flex items-center justify-center mx-auto mb-6">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-3">Order Placed</p>
          <h2 className="text-3xl font-medium tracking-tight text-[#0A0A0A] mb-4">Order Received!</h2>
          <p className="text-sm text-[#737373] leading-relaxed mb-2">
            Your custom order for <span className="font-medium text-[#0A0A0A]">{style?.name}</span> has been submitted.
          </p>
          <p className="text-sm text-[#737373] leading-relaxed mb-8">
            We&apos;ll contact you at <span className="font-medium text-[#0A0A0A]">{form.customerEmail}</span> to confirm details
            {depositAmount > 0 && ` and arrange the ${formatCurrency(depositAmount)} deposit`}.
          </p>

          {/* Order summary */}
          <div className="border border-[#E5E5E5] p-5 text-left mb-8 space-y-3 rounded-lg">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Order Summary</p>
            <div className="flex justify-between text-sm">
              <span className="text-[#737373]">Style</span>
              <span className="font-medium text-[#0A0A0A]">{style?.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#737373]">Fabric</span>
              <span className="font-medium text-[#0A0A0A]">{form.fabricName}</span>
            </div>
            <div className="border-t border-[#E5E5E5] pt-3 flex justify-between text-sm">
              <span className="text-[#737373]">Total</span>
              <span className="font-medium text-[#0A0A0A] tnum">{formatCurrency(totalPrice)}</span>
            </div>
            {depositAmount > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-[#737373]">Deposit due</span>
                <span className="font-medium text-[#0A0A0A] tnum">{formatCurrency(depositAmount)}</span>
              </div>
            )}
            <p className="text-[0.6875rem] text-[#737373] pt-1">Ref: {orderId.slice(0, 8).toUpperCase()}</p>
          </div>

          <Link
            href={`/${slug}`}
            className="inline-flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] hover:text-[#737373] transition-colors"
          >
            Back to Store
          </Link>
        </div>
      </div>
    );
  }

  // ── Loading state ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#0A0A0A] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[0.75rem] uppercase tracking-[0.14em] text-[#737373]">Loading…</p>
        </div>
      </div>
    );
  }

  if (!style) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-[0.75rem] uppercase tracking-[0.14em] text-[#737373] mb-4">Style not found</p>
          <Link href={`/${slug}`} className="text-sm font-medium text-[#0A0A0A] hover:underline">Back to store</Link>
        </div>
      </div>
    );
  }

  const basePrice    = style.basePrice;
  const fabricExtra  = form.fabricExtra;
  const totalPrice   = basePrice + fabricExtra;
  const depositPct   = template?.depositPercent ?? 0;
  const depositAmount = depositPct > 0 ? Math.ceil(totalPrice * depositPct / 100) : 0;

  const inputCls = 'w-full border border-[#E5E5E5] bg-white px-4 py-3 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-[#0A0A0A] transition-colors';
  const errorCls = 'text-[11px] text-red-500 mt-1';
  const labelCls = 'block text-[10px] font-bold uppercase tracking-[0.14em] text-[#737373] mb-1.5';

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-[#E5E5E5]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-11 flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">
          <Link href={`/${slug}`} className="hover:text-[#0A0A0A] transition-colors">Store</Link>
          <span>/</span>
          <Link href={`/${slug}/styles/${styleId}`} className="hover:text-[#0A0A0A] transition-colors truncate max-w-[120px]">
            {style.name}
          </Link>
          <span>/</span>
          <span className="text-[#0A0A0A]">Order</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">

            {/* ── Main form column ────────────────────────────────────── */}
            <div className="lg:col-span-2 space-y-8">
              <div>
                <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Bespoke Order</p>
                <h1 className="text-3xl font-medium tracking-tight text-[#0A0A0A]">Place Custom Order</h1>
              </div>

              {/* ── 1. Fabric selection ─────────────────────────────── */}
              {template && template.fabrics.length > 0 && (
                <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
                  <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">
                    1. Choose Fabric
                  </p>
                  <p className="text-[0.75rem] text-[#737373] mb-5">Select the fabric for your {style.name}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {template.fabrics.map((fabric) => (
                      <button
                        key={fabric.id}
                        type="button"
                        onClick={() => selectFabric(fabric)}
                        className={`relative border-2 p-4 text-left transition-colors ${
                          form.fabricId === fabric.id
                            ? 'border-[#0A0A0A] bg-[#0A0A0A]'
                            : 'border-[#E5E5E5] bg-white hover:border-[#0A0A0A]'
                        }`}
                      >
                        {fabric.imageUrl && (
                          <div className="relative w-8 h-8 rounded-full overflow-hidden mb-3 border border-[#E5E5E5]">
                            <Image src={fabric.imageUrl} alt={fabric.name} fill className="object-cover" />
                          </div>
                        )}
                        <p className={`text-[12px] font-medium ${form.fabricId === fabric.id ? 'text-white' : 'text-[#0A0A0A]'}`}>
                          {fabric.name}
                        </p>
                        <p className={`text-[0.6875rem] mt-0.5 ${form.fabricId === fabric.id ? 'text-white/60' : 'text-[#737373]'}`}>
                          {fabric.priceExtra > 0 ? `+${formatCurrency(fabric.priceExtra)}` : 'Included'}
                        </p>
                        {form.fabricId === fabric.id && (
                          <div className="absolute top-3 right-3 w-5 h-5 bg-white flex items-center justify-center rounded-full">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#0A0A0A" strokeWidth="3">
                              <polyline points="20 6 9 17 4 12"/>
                            </svg>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                  {errors.fabric && <p className={errorCls}>{errors.fabric}</p>}
                </section>
              )}

              {/* ── 2. Measurements ─────────────────────────────────── */}
              <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
                <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">
                  {hasFabrics ? '2.' : '1.'} Your Measurements
                </p>
                <p className="text-[0.75rem] text-[#737373] mb-5">
                  Provide accurate measurements for the best fit. Contact your designer if unsure.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {measurementFields.map((field) => (
                    <div key={field.id}>
                      <label className={labelCls}>
                        {field.label} ({field.unit}){field.required ? ' *' : ''}
                      </label>
                      {field.hint && (
                        <p className="text-[0.6875rem] text-[#737373] mb-1.5">{field.hint}</p>
                      )}
                      <input
                        type="text"
                        placeholder={`e.g. 36 ${field.unit}`}
                        value={form.measurements[field.id] ?? ''}
                        onChange={(e) => setMeasurement(field.id, e.target.value)}
                        className={`${inputCls} ${errors[`m_${field.id}`] ? 'border-red-500' : ''}`}
                      />
                      {errors[`m_${field.id}`] && (
                        <p className={errorCls}>{errors[`m_${field.id}`]}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* ── 3. Your Details ─────────────────────────────────── */}
              <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
                <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">
                  {hasFabrics ? '3.' : '2.'} Your Details
                </p>
                <p className="text-[0.75rem] text-[#737373] mb-5">We&apos;ll use this to contact you about your order.</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Full Name *</label>
                    <input
                      type="text"
                      placeholder="Your name"
                      value={form.customerName}
                      onChange={(e) => setField('customerName', e.target.value)}
                      className={`${inputCls} ${errors.customerName ? 'border-red-500' : ''}`}
                    />
                    {errors.customerName && <p className={errorCls}>{errors.customerName}</p>}
                  </div>

                  <div>
                    <label className={labelCls}>Email Address *</label>
                    <input
                      type="email"
                      placeholder="you@example.com"
                      value={form.customerEmail}
                      onChange={(e) => setField('customerEmail', e.target.value)}
                      className={`${inputCls} ${errors.customerEmail ? 'border-red-500' : ''}`}
                    />
                    {errors.customerEmail && <p className={errorCls}>{errors.customerEmail}</p>}
                  </div>

                  <div>
                    <label className={labelCls}>Phone Number</label>
                    <input
                      type="tel"
                      placeholder="+234 000 000 0000"
                      value={form.customerPhone}
                      onChange={(e) => setField('customerPhone', e.target.value)}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Reference Image URL (optional)</label>
                    <input
                      type="url"
                      placeholder="Paste a link to an image for reference"
                      value={form.referenceImageUrl}
                      onChange={(e) => setField('referenceImageUrl', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label className={labelCls}>Additional Notes (optional)</label>
                  <textarea
                    placeholder="Any special instructions, style preferences, or questions for the designer…"
                    rows={4}
                    value={form.customerNote}
                    onChange={(e) => setField('customerNote', e.target.value)}
                    className={`${inputCls} resize-none`}
                  />
                </div>
              </section>

              {errors.submit && (
                <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 rounded-lg">
                  {errors.submit}
                </div>
              )}
            </div>

            {/* ── Right sidebar: style summary + price ────────────────── */}
            <div className="lg:col-span-1">
              <div className="sticky top-24 space-y-4">
                {/* Style card */}
                <div className="bg-white border border-[#E5E5E5] p-5 rounded-lg">
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-4">Your Order</p>
                  <div className="flex gap-4 mb-4">
                    <div className="relative w-20 h-24 flex-shrink-0 overflow-hidden bg-[#F5F5F5] rounded-lg">
                      {style.imageUrls[0] ? (
                        <Image src={style.imageUrls[0]} alt={style.name} fill className="object-cover" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#CCCCCC" strokeWidth="1">
                            <path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.57a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.57a2 2 0 00-1.34-2.23z"/>
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0A0A0A] leading-snug">{style.name}</p>
                      {form.fabricName && (
                        <p className="text-[0.75rem] text-[#737373] mt-1">{form.fabricName}</p>
                      )}
                      <p className="text-[0.6875rem] text-[#737373] mt-1">
                        {style.estimatedDays} day{style.estimatedDays !== 1 ? 's' : ''} turnaround
                      </p>
                    </div>
                  </div>

                  {/* Price breakdown */}
                  <div className="border-t border-[#E5E5E5] pt-4 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-[#737373]">Base price</span>
                      <span className="text-[#0A0A0A] tnum">{formatCurrency(basePrice)}</span>
                    </div>
                    {fabricExtra > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-[#737373]">Fabric ({form.fabricName})</span>
                        <span className="text-[#0A0A0A] tnum">+{formatCurrency(fabricExtra)}</span>
                      </div>
                    )}
                    <div className="border-t border-[#E5E5E5] pt-2 flex justify-between text-sm font-medium">
                      <span className="text-[#0A0A0A]">Total</span>
                      <span className="text-[#0A0A0A] tnum">{formatCurrency(totalPrice)}</span>
                    </div>
                    {depositAmount > 0 && (
                      <div className="flex justify-between text-[12px] text-[#737373] pt-1">
                        <span>Deposit ({depositPct}%)</span>
                        <span className="font-medium text-[#0A0A0A] tnum">{formatCurrency(depositAmount)}</span>
                      </div>
                    )}
                  </div>

                  {depositAmount > 0 && (
                    <p className="text-[0.6875rem] text-[#737373] mt-3 leading-relaxed">
                      A {depositPct}% deposit of {formatCurrency(depositAmount)} is required to begin. We&apos;ll share payment details after confirming your order.
                    </p>
                  )}
                </div>

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#0A0A0A] text-white py-4 text-[0.75rem] font-medium uppercase tracking-[0.14em] hover:bg-[#1A1A1A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 rounded-full"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Submitting…
                    </>
                  ) : (
                    <>
                      Place Order
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="5" y1="12" x2="19" y2="12"/>
                        <polyline points="12 5 19 12 12 19"/>
                      </svg>
                    </>
                  )}
                </button>

                <p className="text-[0.6875rem] text-center text-[#737373] leading-relaxed">
                  By placing this order you agree to the designer contacting you to confirm details before production begins.
                </p>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
