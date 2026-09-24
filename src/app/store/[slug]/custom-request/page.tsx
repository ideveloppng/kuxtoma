'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../../config/firebase';
import { getMeasurementTemplate, placeCustomOrder, formatCurrency } from '../../../../lib/firestore';
import type { FabricOption, MeasurementField, MeasurementTemplate } from '../../../../lib/types';

const DEFAULT_FIELDS: MeasurementField[] = [
  { id: 'chest',    label: 'Chest / Bust',   unit: 'inches', required: false, hint: 'Measure around the fullest part of your chest' },
  { id: 'waist',    label: 'Waist',          unit: 'inches', required: false, hint: 'Measure around your natural waistline' },
  { id: 'hips',     label: 'Hips',           unit: 'inches', required: false, hint: 'Measure around the fullest part of your hips' },
  { id: 'height',   label: 'Height',         unit: 'inches', required: false, hint: undefined },
  { id: 'shoulder', label: 'Shoulder Width', unit: 'inches', required: false, hint: 'Measure from shoulder seam to shoulder seam' },
  { id: 'sleeve',   label: 'Sleeve Length',  unit: 'inches', required: false, hint: undefined },
];
import { useStore } from '../layout';
import { useAuth } from '../../../../context/AuthContext';

interface FormState {
  description: string;
  fabricId: string;
  fabricName: string;
  fabricExtra: number;
  customFabricType: string;
  measurements: Record<string, string>;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerNote: string;
}

const EMPTY: FormState = {
  description: '',
  fabricId: '',
  fabricName: '',
  fabricExtra: 0,
  customFabricType: '',
  measurements: {},
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  customerNote: '',
};

export default function CustomRequestPage() {
  const params  = useParams();
  const slug    = params.slug as string;
  const { store } = useStore();
  const { user }  = useAuth();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [template,    setTemplate]    = useState<MeasurementTemplate | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [form,        setForm]        = useState<FormState>(EMPTY);
  const [imageFiles,  setImageFiles]  = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [errors,      setErrors]      = useState<Record<string, string>>({});
  const [submitting,  setSubmitting]  = useState(false);
  const [orderId,     setOrderId]     = useState<string | null>(null);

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

  // Revoke object URLs on unmount to prevent memory leaks
  useEffect(() => {
    return () => { imagePreviews.forEach((url) => URL.revokeObjectURL(url)); };
  }, [imagePreviews]);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []).slice(0, 3 - imageFiles.length);
    if (!picked.length) return;
    const combined = [...imageFiles, ...picked].slice(0, 3);
    setImageFiles(combined);
    setImagePreviews(combined.map((f) => URL.createObjectURL(f)));
    e.target.value = '';
  }

  function removeImage(i: number) {
    URL.revokeObjectURL(imagePreviews[i]);
    setImageFiles((prev) => prev.filter((_, idx) => idx !== i));
    setImagePreviews((prev) => prev.filter((_, idx) => idx !== i));
  }

  function selectFabric(fabric: FabricOption) {
    setForm((prev) => ({
      ...prev,
      fabricId: prev.fabricId === fabric.id ? '' : fabric.id,
      fabricName: prev.fabricId === fabric.id ? '' : fabric.name,
      fabricExtra: prev.fabricId === fabric.id ? 0 : fabric.priceExtra,
    }));
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => { const e = { ...prev }; delete e[key as string]; return e; });
  }

  function setMeasurement(fieldId: string, value: string) {
    setForm((prev) => ({ ...prev, measurements: { ...prev.measurements, [fieldId]: value } }));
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

    setSubmitting(true);
    try {
      // Upload reference images
      const uploadedUrls: string[] = [];
      for (const file of imageFiles) {
        const r = ref(storage, `stores/${store.id}/customRequests/${Date.now()}-${file.name}`);
        await uploadBytes(r, file);
        uploadedUrls.push(await getDownloadURL(r));
      }

      // Resolve fabric: template picker takes priority, otherwise custom text
      const resolvedFabricId   = form.fabricId || 'custom';
      const resolvedFabricName = form.fabricId
        ? form.fabricName
        : (form.customFabricType.trim() || 'Not specified');

      const customerId = user
        ? user.uid
        : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      // Extra image URLs appended to customerNote
      const extraImageNote = uploadedUrls.slice(1).length
        ? `\n\nAdditional reference images:\n${uploadedUrls.slice(1).join('\n')}`
        : '';

      const id = await placeCustomOrder(store.id, {
        styleId:           'custom',
        styleName:         form.description.slice(0, 80),
        fabricId:          resolvedFabricId,
        fabricName:        resolvedFabricName,
        measurements:      form.measurements,
        customerNote:      (form.customerNote.trim() + extraImageNote) || undefined,
        referenceImageUrl: uploadedUrls[0] ?? undefined,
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
          <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-3">Request Sent</p>
          <h2 className="text-3xl font-medium tracking-tight text-[#0A0A0A] mb-4">Request Received!</h2>
          <p className="text-sm text-[#737373] leading-relaxed mb-8">
            We got your request and will contact you at{' '}
            <span className="font-medium text-[#0A0A0A]">{form.customerEmail}</span> with a quote and next steps.
          </p>
          <div className="border border-[#E5E5E5] p-5 text-left mb-8 space-y-3 rounded-lg">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Your Request</p>
            <p className="text-sm text-[#0A0A0A] leading-relaxed">{form.description}</p>
            {(form.fabricId || form.customFabricType.trim()) && (
              <div className="flex justify-between text-sm border-t border-[#E5E5E5] pt-3">
                <span className="text-[#737373]">Fabric</span>
                <span className="font-medium text-[#0A0A0A]">
                  {form.fabricId ? form.fabricName : form.customFabricType}
                </span>
              </div>
            )}
            {imagePreviews.length > 0 && (
              <div className="border-t border-[#E5E5E5] pt-3">
                <p className="text-[0.6875rem] text-[#737373] mb-2">Reference images attached</p>
                <div className="flex gap-2">
                  {imagePreviews.map((url, i) => (
                    <div key={i} className="relative w-12 h-12 overflow-hidden border border-[#E5E5E5] rounded-lg">
                      <Image src={url} alt={`ref ${i + 1}`} fill className="object-cover" />
                    </div>
                  ))}
                </div>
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

  const inputCls = 'w-full border border-[#E5E5E5] bg-white px-4 py-3 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none focus:border-[#0A0A0A] transition-colors';
  const errorCls = 'text-[11px] text-red-500 mt-1';
  const labelCls = 'block text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1.5';

  // Section numbering
  let step = 1;
  const hasFabrics = !loading && template && template.fabrics.length > 0;
  const measurementFields = template?.fields.length ? template.fields : DEFAULT_FIELDS;

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-[#E5E5E5]">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 h-11 flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">
          <Link href={`/${slug}`} className="hover:text-[#0A0A0A] transition-colors">Store</Link>
          <span>/</span>
          <span className="text-[#0A0A0A]">Custom Request</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-6">
          <div>
            <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-1">Bespoke Order</p>
            <h1 className="text-3xl font-medium tracking-tight text-[#0A0A0A]">Custom Request</h1>
            <p className="text-sm text-[#737373] mt-2">
              Tell us what you have in mind and we&apos;ll get back to you with a quote.
            </p>
          </div>

          {/* ── 1. Description ───────────────────────────────────────── */}
          <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
            <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">{step++}. What would you like made?</p>
            <p className="text-[0.75rem] text-[#737373] mb-5">Describe the outfit, style or occasion. The more detail the better.</p>
            <textarea
              rows={5}
              placeholder="e.g. A lace A-line gown for a wedding, knee-length, with a sweetheart neckline and short sleeves…"
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              className={`${inputCls} resize-none ${errors.description ? 'border-red-500' : ''}`}
            />
            {errors.description && <p className={errorCls}>{errors.description}</p>}
          </section>

          {/* ── 2. Reference images ──────────────────────────────────── */}
          <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
            <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">{step++}. Reference Images (optional)</p>
            <p className="text-[0.75rem] text-[#737373] mb-5">Upload up to 3 inspiration photos to help us understand your vision.</p>

            {imagePreviews.length > 0 && (
              <div className="flex gap-3 mb-4 flex-wrap">
                {imagePreviews.map((url, i) => (
                  <div key={i} className="relative w-24 h-28 flex-shrink-0">
                    <div className="relative w-full h-full overflow-hidden border border-[#E5E5E5]">
                      <Image src={url} alt={`Reference ${i + 1}`} fill className="object-cover" />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      aria-label="Remove image"
                      className="absolute -top-2 -right-2 w-5 h-5 bg-[#0A0A0A] text-white flex items-center justify-center text-[0.6875rem] rounded-full"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {imageFiles.length < 3 && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleImageChange}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full flex items-center gap-2 border border-dashed border-[#CCCCCC] hover:border-[#0A0A0A] transition-colors px-5 py-3 text-[0.75rem] font-medium text-[#737373] hover:text-[#0A0A0A]"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                    <polyline points="17 8 12 3 7 8"/>
                    <line x1="12" y1="3" x2="12" y2="15"/>
                  </svg>
                  {imageFiles.length === 0 ? 'Upload Images' : `Add More (${3 - imageFiles.length} left)`}
                </button>
              </>
            )}
          </section>

          {/* ── 3. Fabric ────────────────────────────────────────────── */}
          <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
            <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">{step++}. Fabric Type</p>
            <p className="text-[0.75rem] text-[#737373] mb-5">
              {hasFabrics ? 'Select from available fabrics or describe your preference.' : 'Describe the fabric or material you have in mind.'}
            </p>

            {/* Template fabric picker */}
            {hasFabrics && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                {template!.fabrics.map((fabric) => (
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
                    {fabric.priceExtra > 0 && (
                      <p className={`text-[0.6875rem] mt-0.5 ${form.fabricId === fabric.id ? 'text-white/60' : 'text-[#737373]'}`}>
                        +{formatCurrency(fabric.priceExtra)}
                      </p>
                    )}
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
            )}

            {/* Free-text fabric field (shown always; label changes if picker present) */}
            <div>
              {hasFabrics && (
                <label className={labelCls}>Or describe your own preference</label>
              )}
              <input
                type="text"
                placeholder="e.g. Ankara, Lace, Aso-oke, Chiffon…"
                value={form.customFabricType}
                onChange={(e) => setField('customFabricType', e.target.value)}
                disabled={!!form.fabricId}
                className={`${inputCls} ${form.fabricId ? 'opacity-40 cursor-not-allowed bg-[#F5F5F5]' : ''}`}
              />
              {form.fabricId && (
                <p className="text-[0.6875rem] text-[#737373] mt-1">Clear the fabric selection above to type a custom preference.</p>
              )}
            </div>
          </section>

          {/* ── 4. Measurements (optional) ──────────────────────────── */}
          {!loading && (
            <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
              <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">{step++}. Measurements (optional)</p>
              <p className="text-[0.75rem] text-[#737373] mb-5">
                Providing measurements helps us quote accurately. You can share them later too.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {measurementFields.map((field) => (
                  <div key={field.id}>
                    <label className={labelCls}>{field.label} ({field.unit})</label>
                    {field.hint && <p className="text-[0.6875rem] text-[#737373] mb-1.5">{field.hint}</p>}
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

          {/* ── Your Details ─────────────────────────────────────────── */}
          <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
            <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">{step++}. Your Details</p>
            <p className="text-[0.75rem] text-[#737373] mb-5">We&apos;ll send your quote and confirm next steps here.</p>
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
              <div className="sm:col-span-2">
                <label className={labelCls}>Phone Number</label>
                <input
                  type="tel"
                  placeholder="+234 000 000 0000"
                  value={form.customerPhone}
                  onChange={(e) => setField('customerPhone', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="mt-4">
              <label className={labelCls}>Additional Notes (optional)</label>
              <textarea
                rows={3}
                placeholder="Delivery timeline, budget, occasion, or anything else…"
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

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#0A0A0A] text-white py-4 text-[0.75rem] font-medium uppercase tracking-[0.14em] hover:bg-[#1A1A1A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 rounded-full"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                {imageFiles.length > 0 ? 'Uploading & Sending…' : 'Sending…'}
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

          <p className="text-[0.6875rem] text-center text-[#737373] leading-relaxed">
            No commitment until you approve the quote. We&apos;ll contact you to discuss details.
          </p>
        </div>
      </form>
    </div>
  );
}
