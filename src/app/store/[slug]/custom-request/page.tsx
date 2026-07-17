'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { getMeasurementTemplate, placeCustomOrder, formatCurrency } from '../../../../lib/firestore';
import type { FabricOption, MeasurementTemplate } from '../../../../lib/types';
import { useStore } from '../layout';
import { useAuth } from '../../../../context/AuthContext';

interface FormState {
  description: string;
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

const EMPTY: FormState = {
  description: '',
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

export default function CustomRequestPage() {
  const params  = useParams();
  const slug    = params.slug as string;
  const { store } = useStore();
  const { user }  = useAuth();

  const [template,   setTemplate]   = useState<MeasurementTemplate | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [form,       setForm]       = useState<FormState>(EMPTY);
  const [errors,     setErrors]     = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [orderId,    setOrderId]    = useState<string | null>(null);

  useEffect(() => {
    if (!store) return;
    getMeasurementTemplate(store.id)
      .then((t) => {
        setTemplate(t);
        if (t && t.fabrics.length === 1) {
          const f = t.fabrics[0];
          setForm((prev) => ({ ...prev, fabricId: f.id, fabricName: f.name, fabricExtra: f.priceExtra }));
        }
      })
      .finally(() => setLoading(false));
  }, [store]);

  useEffect(() => {
    if (user?.email) {
      setForm((prev) => ({
        ...prev,
        customerEmail: user.email ?? prev.customerEmail,
        customerName:  user.displayName ?? prev.customerName,
      }));
    }
  }, [user]);

  function selectFabric(fabric: FabricOption) {
    setForm((prev) => ({ ...prev, fabricId: fabric.id, fabricName: fabric.name, fabricExtra: fabric.priceExtra }));
    setErrors((prev) => { const e = { ...prev }; delete e.fabric; return e; });
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => { const e = { ...prev }; delete e[key as string]; return e; });
  }

  function setMeasurement(fieldId: string, value: string) {
    setForm((prev) => ({ ...prev, measurements: { ...prev.measurements, [fieldId]: value } }));
    setErrors((prev) => { const e = { ...prev }; delete e[`m_${fieldId}`]; return e; });
  }

  const validate = useCallback(() => {
    const e: Record<string, string> = {};
    if (!form.description.trim()) e.description = 'Please describe what you would like made';
    if (!form.customerName.trim()) e.customerName = 'Name is required';
    if (!form.customerEmail.trim()) e.customerEmail = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.customerEmail)) e.customerEmail = 'Invalid email address';
    return e;
  }, [form]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    if (!store) return;

    const customerId = user
      ? user.uid
      : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setSubmitting(true);
    try {
      const id = await placeCustomOrder(store.id, {
        styleId:           'custom',
        styleName:         form.description.slice(0, 80),
        fabricId:          form.fabricId  || 'none',
        fabricName:        form.fabricName || 'Not specified',
        measurements:      form.measurements,
        customerNote:      form.customerNote.trim() || undefined,
        referenceImageUrl: form.referenceImageUrl.trim() || undefined,
        customerId,
        customerName:      form.customerName.trim(),
        customerEmail:     form.customerEmail.trim().toLowerCase(),
        customerPhone:     form.customerPhone.trim() || undefined,
        basePrice:         0,
        fabricExtra:       form.fabricExtra,
        totalPrice:        form.fabricExtra,
        depositAmount:     0,
        depositPaid:       false,
        balancePaid:       false,
        status:            'pending',
      });
      setOrderId(id);
    } catch {
      setErrors({ submit: 'Something went wrong. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  // ── Success ───────────────────────────────────────────────────────────────────
  if (orderId) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-5">
        <div className="max-w-md w-full text-center py-20">
          <div className="w-14 h-14 bg-[#0A0A0A] flex items-center justify-center mx-auto mb-6">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-[#AAAAAA] mb-3">Request Sent</p>
          <h2 className="text-3xl font-bold tracking-tighter text-[#0A0A0A] mb-4">Request Received!</h2>
          <p className="text-sm text-[#737373] leading-relaxed mb-8">
            We got your custom request and will contact you at{' '}
            <span className="font-bold text-[#0A0A0A]">{form.customerEmail}</span> with a quote and next steps.
          </p>
          <div className="border border-[#E5E5E5] p-5 text-left mb-8 space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA]">Your Request</p>
            <p className="text-sm text-[#0A0A0A] leading-relaxed">{form.description}</p>
            {form.fabricName && form.fabricId !== '' && (
              <div className="flex justify-between text-sm border-t border-[#E5E5E5] pt-3">
                <span className="text-[#737373]">Fabric preference</span>
                <span className="font-bold text-[#0A0A0A]">{form.fabricName}</span>
              </div>
            )}
            <p className="text-[10px] text-[#AAAAAA]">Ref: {orderId.slice(0, 8).toUpperCase()}</p>
          </div>
          <Link
            href={`/${slug}`}
            className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] hover:text-[#737373] transition-colors"
          >
            ← Back to Store
          </Link>
        </div>
      </div>
    );
  }

  const inputCls = 'w-full border border-[#E5E5E5] bg-white px-4 py-3 text-sm text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-[#0A0A0A] transition-colors';
  const errorCls = 'text-[11px] text-red-500 mt-1';
  const labelCls = 'block text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1.5';

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-[#E5E5E5]">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 h-11 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#AAAAAA]">
          <Link href={`/${slug}`} className="hover:text-[#0A0A0A] transition-colors">Store</Link>
          <span>/</span>
          <span className="text-[#0A0A0A]">Custom Request</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-6">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-[#AAAAAA] mb-1">Bespoke Order</p>
            <h1 className="text-3xl font-bold tracking-tighter text-[#0A0A0A]">Custom Request</h1>
            <p className="text-sm text-[#737373] mt-2">
              Tell us what you have in mind and we&apos;ll get back to you with a quote.
            </p>
          </div>

          {/* ── 1. What would you like? ─────────────────────────────────── */}
          <section className="bg-white border border-[#E5E5E5] p-6">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1">1. What would you like made?</p>
            <p className="text-[11px] text-[#AAAAAA] mb-5">Describe the outfit, style or occasion — the more detail the better.</p>
            <textarea
              rows={5}
              placeholder="e.g. A lace A-line gown for a wedding, knee-length, with a sweetheart neckline and short sleeves…"
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              className={`${inputCls} resize-none ${errors.description ? 'border-red-500' : ''}`}
            />
            {errors.description && <p className={errorCls}>{errors.description}</p>}
          </section>

          {/* ── 2. Fabric preference ──────────────────────────────────────── */}
          {!loading && template && template.fabrics.length > 0 && (
            <section className="bg-white border border-[#E5E5E5] p-6">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1">2. Fabric Preference (optional)</p>
              <p className="text-[11px] text-[#AAAAAA] mb-5">Select a fabric if you have one in mind — we can discuss alternatives later.</p>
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
                    <p className={`text-[12px] font-bold ${form.fabricId === fabric.id ? 'text-white' : 'text-[#0A0A0A]'}`}>
                      {fabric.name}
                    </p>
                    {fabric.priceExtra > 0 && (
                      <p className={`text-[10px] mt-0.5 ${form.fabricId === fabric.id ? 'text-white/60' : 'text-[#737373]'}`}>
                        +{formatCurrency(fabric.priceExtra)}
                      </p>
                    )}
                    {form.fabricId === fabric.id && (
                      <div className="absolute top-3 right-3 w-5 h-5 bg-white flex items-center justify-center">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#0A0A0A" strokeWidth="3">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* ── 3. Measurements (optional) ───────────────────────────────── */}
          {!loading && template && template.fields.length > 0 && (
            <section className="bg-white border border-[#E5E5E5] p-6">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1">
                {template.fabrics.length > 0 ? '3.' : '2.'} Measurements (optional)
              </p>
              <p className="text-[11px] text-[#AAAAAA] mb-5">
                Providing measurements now helps us quote accurately. You can also share them later.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {template.fields.map((field) => (
                  <div key={field.id}>
                    <label className={labelCls}>
                      {field.label} ({field.unit})
                    </label>
                    {field.hint && <p className="text-[10px] text-[#AAAAAA] mb-1.5">{field.hint}</p>}
                    <input
                      type="text"
                      placeholder={`e.g. 36 ${field.unit}`}
                      value={form.measurements[field.id] ?? ''}
                      onChange={(e) => setMeasurement(field.id, e.target.value)}
                      className={inputCls}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── Your Details ─────────────────────────────────────────────── */}
          <section className="bg-white border border-[#E5E5E5] p-6">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-1">
              {!loading && template
                ? `${(template.fabrics.length > 0 ? 1 : 0) + (template.fields.length > 0 ? 1 : 0) + 2}.`
                : '2.'} Your Details
            </p>
            <p className="text-[11px] text-[#AAAAAA] mb-5">We&apos;ll use this to send you a quote and confirm next steps.</p>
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
                  placeholder="Link to an inspiration photo"
                  value={form.referenceImageUrl}
                  onChange={(e) => setField('referenceImageUrl', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="mt-4">
              <label className={labelCls}>Additional Notes (optional)</label>
              <textarea
                rows={3}
                placeholder="Any other details — delivery timeline, budget, occasion…"
                value={form.customerNote}
                onChange={(e) => setField('customerNote', e.target.value)}
                className={`${inputCls} resize-none`}
              />
            </div>
          </section>

          {errors.submit && (
            <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {errors.submit}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#0A0A0A] text-white py-4 text-[11px] font-bold uppercase tracking-[0.25em] hover:bg-[#1A1A1A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Sending…
              </>
            ) : (
              <>
                Send Request
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12"/>
                  <polyline points="12 5 19 12 12 19"/>
                </svg>
              </>
            )}
          </button>

          <p className="text-[10px] text-center text-[#AAAAAA] leading-relaxed">
            We&apos;ll review your request and get back to you — no commitment until you approve the quote.
          </p>
        </div>
      </form>
    </div>
  );
}
