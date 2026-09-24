'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  getSalonServiceById,
  getSalonAvailability,
  getBlockedSlots,
  getAppointments,
  bookAppointment,
  formatCurrency,
} from '../../../../../../lib/firestore';
import type { SalonService, SalonAvailability, BlockedSlot, Appointment } from '../../../../../../lib/types';
import { useStore } from '../../../layout';
import { useAuth } from '../../../../../../context/AuthContext';

const DAYS_OF_WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_LABELS = ['S','M','T','W','T','F','S'];

function toDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addMinutes(time: string, mins: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + mins;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function timeToMins(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function generateSlots(avail: SalonAvailability, dayKey: typeof DAYS_OF_WEEK[number], durationMins: number): string[] {
  const day = avail[dayKey] as { open: boolean; from: string; to: string } | undefined;
  if (!day?.open) return [];
  const slots: string[] = [];
  const endMins = timeToMins(day.to) - durationMins;
  let cur = timeToMins(day.from);
  while (cur <= endMins) {
    slots.push(`${String(Math.floor(cur / 60)).padStart(2, '0')}:${String(cur % 60).padStart(2, '0')}`);
    cur += avail.slotIntervalMinutes;
  }
  return slots;
}

function isSlotTaken(slot: string, durationMins: number, appointments: Appointment[], bufferMins: number): boolean {
  const slotStart = timeToMins(slot);
  const slotEnd = slotStart + durationMins;
  return appointments.some((a) => {
    const aStart = timeToMins(a.startTime);
    const aEnd = timeToMins(a.endTime) + bufferMins;
    return slotStart < aEnd && slotEnd > aStart;
  });
}

function isDateFullyBlocked(date: string, blocked: BlockedSlot[]): boolean {
  return blocked.some((b) => b.date === date && !b.from && !b.to);
}

function isDayOpen(avail: SalonAvailability, date: Date): boolean {
  const dayKey = DAYS_OF_WEEK[date.getDay()];
  const day = avail[dayKey] as { open: boolean } | undefined;
  return day?.open ?? false;
}

interface CustomerForm {
  name: string;
  email: string;
  phone: string;
  note: string;
}

export default function BookingPage() {
  const params = useParams();
  const slug = params.slug as string;
  const serviceId = params.serviceId as string;
  const { store } = useStore();
  const { user } = useAuth();

  const [service, setService] = useState<SalonService | null>(null);
  const [availability, setAvailability] = useState<SalonAvailability | null>(null);
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlot[]>([]);
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [viewMonth, setViewMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dayAppointments, setDayAppointments] = useState<Appointment[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [customer, setCustomer] = useState<CustomerForm>({ name: '', email: '', phone: '', note: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [appointmentId, setAppointmentId] = useState<string | null>(null);

  useEffect(() => {
    if (!store) return;
    Promise.all([
      getSalonServiceById(store.id, serviceId),
      getSalonAvailability(store.id),
      getBlockedSlots(store.id),
    ]).then(([sv, av, bl]) => {
      setService(sv);
      setAvailability(av);
      setBlockedSlots(bl);
      setLoading(false);
    });
  }, [store, serviceId]);

  useEffect(() => {
    if (user?.email) {
      setCustomer((prev) => ({
        ...prev,
        email: user.email ?? prev.email,
        name: user.displayName ?? prev.name,
      }));
    }
  }, [user]);

  useEffect(() => {
    if (!selectedDate || !store) return;
    setSlotsLoading(true);
    getAppointments(store.id, selectedDate)
      .then((appts) => { setDayAppointments(appts); setSlotsLoading(false); })
      .catch(() => setSlotsLoading(false));
  }, [selectedDate, store]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const maxDate = availability
    ? new Date(today.getTime() + availability.maxAdvanceBookingDays * 86400000)
    : new Date(today.getTime() + 60 * 86400000);

  const calYear = viewMonth.getFullYear();
  const calMonth = viewMonth.getMonth();
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  function isDateDisabled(d: Date): boolean {
    if (d < today) return true;
    if (d > maxDate) return true;
    if (!availability) return true;
    if (!isDayOpen(availability, d)) return true;
    if (isDateFullyBlocked(toDateStr(d), blockedSlots)) return true;
    return false;
  }

  function handleDateSelect(day: number) {
    const d = new Date(calYear, calMonth, day);
    if (isDateDisabled(d)) return;
    const ds = toDateStr(d);
    setSelectedDate(ds);
    setSelectedTime(null);
    setStep(2);
  }

  const slots = useCallback((): string[] => {
    if (!availability || !selectedDate) return [];
    const d = new Date(selectedDate + 'T00:00:00');
    const dayKey = DAYS_OF_WEEK[d.getDay()];
    return generateSlots(availability, dayKey, service?.durationMinutes ?? 60);
  }, [availability, selectedDate, service])();

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!customer.name.trim()) e.name = 'Name is required';
    if (!customer.email.trim()) e.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) e.email = 'Invalid email';
    if (!customer.phone.trim()) e.phone = 'Phone number is required';
    return e;
  }

  async function handleBook() {
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    if (!store || !service || !selectedDate || !selectedTime) return;

    const endTime = addMinutes(selectedTime, service.durationMinutes);
    const depositAmount = availability
      ? Math.ceil((service.salePrice ?? service.price) * (availability.depositPercent / 100))
      : 0;

    setSubmitting(true);
    try {
      const id = await bookAppointment(store.id, {
        serviceId: service.id,
        serviceName: service.name,
        servicePrice: service.salePrice ?? service.price,
        serviceDurationMinutes: service.durationMinutes,
        date: selectedDate,
        startTime: selectedTime,
        endTime,
        customerId: user?.uid ?? `guest_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        customerName: customer.name.trim(),
        customerEmail: customer.email.trim().toLowerCase(),
        customerPhone: customer.phone.trim() || undefined,
        customerNote: customer.note.trim() || undefined,
        status: 'confirmed',
        depositPaid: false,
        depositAmount,
      });
      setAppointmentId(id);
      setStep(4);
    } catch {
      setErrors({ submit: 'Something went wrong. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#0A0A0A] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[0.75rem] uppercase tracking-[0.14em] text-[#AAAAAA]">Loading…</p>
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-[0.75rem] uppercase tracking-[0.14em] text-[#AAAAAA] mb-4">Service not found</p>
          <Link href={`/${slug}/services`} className="text-sm font-medium text-[#0A0A0A] hover:underline">Back to services</Link>
        </div>
      </div>
    );
  }

  const depositPercent = availability?.depositPercent ?? 0;
  const servicePrice = service.salePrice ?? service.price;
  const depositAmount = depositPercent > 0 ? Math.ceil(servicePrice * depositPercent / 100) : 0;

  const inputCls = 'w-full border border-[#E5E5E5] bg-white px-4 py-3 text-sm text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-[#0A0A0A] transition-colors';
  const labelCls = 'block text-[10px] font-bold uppercase tracking-[0.14em] text-[#737373] mb-1.5';
  const errorCls = 'text-[11px] text-red-500 mt-1';

  // ── Step 4: Confirmation ──────────────────────────────────────────────────────
  if (step === 4 && appointmentId) {
    const dateObj = selectedDate ? new Date(selectedDate + 'T00:00:00') : null;
    const dateLabel = dateObj
      ? dateObj.toLocaleDateString('en-NG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
      : selectedDate;
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-5">
        <div className="max-w-md w-full text-center py-20">
          <div className="w-14 h-14 bg-[#0A0A0A] flex items-center justify-center mx-auto mb-6">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#AAAAAA] mb-3">Booking Confirmed</p>
          <h2 className="text-3xl font-medium tracking-tight text-[#0A0A0A] mb-4">You&apos;re booked!</h2>
          <p className="text-sm text-[#737373] leading-relaxed mb-8">
            Your appointment for <span className="font-medium text-[#0A0A0A]">{service.name}</span> has been confirmed.
            We&apos;ll see you on {dateLabel} at {selectedTime}.
          </p>

          <div className="border border-[#E5E5E5] p-5 text-left mb-8 space-y-3 rounded-lg">
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#AAAAAA]">Appointment Summary</p>
            <div className="flex justify-between text-sm">
              <span className="text-[#737373]">Service</span>
              <span className="font-medium text-[#0A0A0A]">{service.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#737373]">Date</span>
              <span className="font-medium text-[#0A0A0A]">{dateLabel}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#737373]">Time</span>
              <span className="font-medium text-[#0A0A0A]">{selectedTime}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#737373]">Duration</span>
              <span className="font-medium text-[#0A0A0A]">{service.durationMinutes} minutes</span>
            </div>
            <div className="border-t border-[#E5E5E5] pt-3 flex justify-between text-sm">
              <span className="text-[#737373]">Total</span>
              <span className="font-medium text-[#0A0A0A] tnum">{formatCurrency(servicePrice)}</span>
            </div>
            {depositAmount > 0 ? (
              <div className="flex justify-between text-[12px] text-[#737373]">
                <span>Deposit ({depositPercent}%)</span>
                <span className="font-medium text-[#0A0A0A] tnum">{formatCurrency(depositAmount)}</span>
              </div>
            ) : (
              <p className="text-[0.75rem] text-[#737373]">Pay at salon, no deposit required.</p>
            )}
            <p className="text-[0.6875rem] text-[#AAAAAA] pt-1">Ref: {appointmentId.slice(0, 8).toUpperCase()}</p>
          </div>

          <Link href={`/${slug}`}
            className="inline-flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] hover:text-[#737373] transition-colors">
            Back to Store
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="bg-white border-b border-[#E5E5E5]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-11 flex items-center gap-2 text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#AAAAAA]">
          <Link href={`/${slug}`} className="hover:text-[#0A0A0A] transition-colors">Home</Link>
          <span>/</span>
          <Link href={`/${slug}/services/${serviceId}`} className="hover:text-[#0A0A0A] transition-colors truncate max-w-[120px]">
            {service.name}
          </Link>
          <span>/</span>
          <span className="text-[#0A0A0A]">Book</span>
        </div>
      </div>

      {/* Step indicator */}
      <div className="bg-white border-b border-[#E5E5E5]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-4">
          <div className="flex items-center gap-3">
            {(['Date', 'Time', 'Details', 'Confirm'] as const).map((label, i) => {
              const n = i + 1;
              const active = step === n;
              const done = step > n;
              return (
                <div key={label} className="flex items-center gap-2">
                  <div className={`w-6 h-6 flex items-center justify-center text-[0.6875rem] font-medium ${
                    done ? 'bg-[#0A0A0A] text-white' : active ? 'bg-[#0A0A0A] text-white' : 'bg-[#E5E5E5] text-[#737373]'
                  }`}>
                    {done ? '✓' : n}
                  </div>
                  <span className={`text-[0.6875rem] font-medium uppercase tracking-[0.14em] hidden sm:inline ${
                    active ? 'text-[#0A0A0A]' : 'text-[#AAAAAA]'
                  }`}>{label}</span>
                  {i < 3 && <span className="h-px w-3 bg-[#E5E5E5]" />}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">
          <div className="lg:col-span-2 space-y-6">
            <div>
              <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-[#AAAAAA] mb-1">Book Appointment</p>
              <h1 className="text-2xl font-medium tracking-tight text-[#0A0A0A]">{service.name}</h1>
            </div>

            {/* ── Step 1: Calendar ─────────────────────────────────── */}
            {step >= 1 && (
              <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">1. Select Date</p>
                  {selectedDate && step > 1 && (
                    <button onClick={() => setStep(1)} className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A]">
                      Change
                    </button>
                  )}
                </div>
                {selectedDate && step > 1 ? (
                  <p className="text-sm font-medium text-[#0A0A0A] mt-3">
                    {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-NG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  </p>
                ) : (
                  <>
                    <div className="flex items-center justify-between mt-4 mb-4">
                      <button
                        onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                        className="w-8 h-8 flex items-center justify-center border border-[#E5E5E5] hover:border-[#0A0A0A] transition-colors rounded-lg"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="15 18 9 12 15 6"/>
                        </svg>
                      </button>
                      <p className="text-sm font-medium text-[#0A0A0A]">
                        {MONTH_NAMES[calMonth]} {calYear}
                      </p>
                      <button
                        onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                        className="w-8 h-8 flex items-center justify-center border border-[#E5E5E5] hover:border-[#0A0A0A] transition-colors rounded-lg"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="9 18 15 12 9 6"/>
                        </svg>
                      </button>
                    </div>
                    <div className="grid grid-cols-7 gap-1 mb-2">
                      {DAY_LABELS.map((d) => (
                        <div key={d} className="text-center text-[0.6875rem] font-medium text-[#AAAAAA] py-1">{d}</div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {Array.from({ length: firstDay }).map((_, i) => <div key={`e-${i}`} />)}
                      {Array.from({ length: daysInMonth }).map((_, i) => {
                        const day = i + 1;
                        const d = new Date(calYear, calMonth, day);
                        const ds = toDateStr(d);
                        const disabled = isDateDisabled(d);
                        const selected = ds === selectedDate;
                        return (
                          <button
                            key={day}
                            onClick={() => handleDateSelect(day)}
                            disabled={disabled}
                            className={`aspect-square flex items-center justify-center text-sm font-medium transition-colors ${
                              selected
                                ? 'bg-[#0A0A0A] text-white'
                                : disabled
                                ? 'text-[#DDDDDD] cursor-not-allowed'
                                : 'hover:bg-[#F5F5F5] text-[#0A0A0A]'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </section>
            )}

            {/* ── Step 2: Time slot ────────────────────────────────── */}
            {step >= 2 && (
              <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">2. Select Time</p>
                  {selectedTime && step > 2 && (
                    <button onClick={() => setStep(2)} className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] hover:text-[#0A0A0A]">
                      Change
                    </button>
                  )}
                </div>
                {selectedTime && step > 2 ? (
                  <p className="text-sm font-medium text-[#0A0A0A] mt-3">{selectedTime}</p>
                ) : slotsLoading ? (
                  <p className="text-[0.75rem] text-[#AAAAAA] mt-4">Loading available slots…</p>
                ) : slots.length === 0 ? (
                  <p className="text-[0.75rem] text-[#737373] mt-4">No available slots for this date.</p>
                ) : (
                  <div className="mt-4 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                    {slots.map((slot) => {
                      const taken = isSlotTaken(slot, service.durationMinutes, dayAppointments, availability?.bufferMinutes ?? 0);
                      const isSelected = slot === selectedTime;
                      return (
                        <button
                          key={slot}
                          disabled={taken}
                          onClick={() => {
                            if (taken) return;
                            setSelectedTime(slot);
                            setStep(3);
                          }}
                          className={`py-2.5 text-[12px] font-medium border transition-colors ${
                            isSelected
                              ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                              : taken
                              ? 'bg-[#F5F5F5] text-[#CCCCCC] border-[#E5E5E5] cursor-not-allowed line-through'
                              : 'border-[#E5E5E5] text-[#0A0A0A] hover:border-[#0A0A0A]'
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ── Step 3: Customer Details ─────────────────────────── */}
            {step >= 3 && (
              <section className="bg-white border border-[#E5E5E5] p-6 rounded-lg">
                <p className="text-[0.75rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] mb-1">3. Your Details</p>
                <p className="text-[0.75rem] text-[#AAAAAA] mb-5">We&apos;ll use this to confirm your appointment.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Full Name *</label>
                    <input
                      type="text"
                      placeholder="Your name"
                      value={customer.name}
                      onChange={(e) => { setCustomer((p) => ({ ...p, name: e.target.value })); setErrors((p) => { const r = { ...p }; delete r.name; return r; }); }}
                      className={`${inputCls} ${errors.name ? 'border-red-500' : ''}`}
                    />
                    {errors.name && <p className={errorCls}>{errors.name}</p>}
                  </div>
                  <div>
                    <label className={labelCls}>Email Address *</label>
                    <input
                      type="email"
                      placeholder="you@example.com"
                      value={customer.email}
                      onChange={(e) => { setCustomer((p) => ({ ...p, email: e.target.value })); setErrors((p) => { const r = { ...p }; delete r.email; return r; }); }}
                      className={`${inputCls} ${errors.email ? 'border-red-500' : ''}`}
                    />
                    {errors.email && <p className={errorCls}>{errors.email}</p>}
                  </div>
                  <div>
                    <label className={labelCls}>Phone Number *</label>
                    <input
                      type="tel"
                      placeholder="+234 000 000 0000"
                      value={customer.phone}
                      onChange={(e) => { setCustomer((p) => ({ ...p, phone: e.target.value })); setErrors((p) => { const r = { ...p }; delete r.phone; return r; }); }}
                      className={`${inputCls} ${errors.phone ? 'border-red-500' : ''}`}
                    />
                    {errors.phone && <p className={errorCls}>{errors.phone}</p>}
                  </div>
                </div>
                <div className="mt-4">
                  <label className={labelCls}>Additional Notes (optional)</label>
                  <textarea
                    placeholder="Any special requests or info for your appointment…"
                    rows={3}
                    value={customer.note}
                    onChange={(e) => setCustomer((p) => ({ ...p, note: e.target.value }))}
                    className={`${inputCls} resize-none`}
                  />
                </div>
                {errors.submit && (
                  <div className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 rounded-lg">
                    {errors.submit}
                  </div>
                )}
                <button
                  onClick={handleBook}
                  disabled={submitting}
                  className="mt-6 w-full bg-[#0A0A0A] text-white py-4 text-[0.75rem] font-medium uppercase tracking-[0.14em] hover:bg-[#1A1A1A] transition-colors disabled:opacity-50 flex items-center justify-center gap-3 rounded-full"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Booking…
                    </>
                  ) : (
                    <>
                      Confirm Booking
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                      </svg>
                    </>
                  )}
                </button>
              </section>
            )}
          </div>

          {/* ── Sidebar: Service Summary ──────────────────────────── */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-4">
              <div className="bg-white border border-[#E5E5E5] p-5 rounded-lg">
                <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#AAAAAA] mb-4">Booking Summary</p>
                <p className="text-sm font-medium text-[#0A0A0A] mb-1">{service.name}</p>
                {service.category && <p className="text-[0.75rem] text-[#AAAAAA] mb-3">{service.category}</p>}

                <div className="border-t border-[#E5E5E5] pt-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-[#737373]">Duration</span>
                    <span className="text-[#0A0A0A]">{service.durationMinutes} min</span>
                  </div>
                  {selectedDate && (
                    <div className="flex justify-between text-sm">
                      <span className="text-[#737373]">Date</span>
                      <span className="text-[#0A0A0A] text-right text-[12px]">
                        {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                  )}
                  {selectedTime && (
                    <div className="flex justify-between text-sm">
                      <span className="text-[#737373]">Time</span>
                      <span className="text-[#0A0A0A]">{selectedTime}</span>
                    </div>
                  )}
                  <div className="border-t border-[#E5E5E5] pt-2 flex justify-between text-sm font-medium">
                    <span className="text-[#0A0A0A]">Price</span>
                    <span className="text-[#0A0A0A] tnum">{formatCurrency(servicePrice)}</span>
                  </div>
                  {depositAmount > 0 ? (
                    <>
                      <div className="flex justify-between text-[12px] text-[#737373]">
                        <span>Deposit ({depositPercent}%)</span>
                        <span className="font-medium text-[#0A0A0A] tnum">{formatCurrency(depositAmount)}</span>
                      </div>
                      <p className="text-[0.6875rem] text-[#AAAAAA] leading-relaxed">
                        A {depositPercent}% deposit of {formatCurrency(depositAmount)} is required. Payment details will be provided.
                      </p>
                    </>
                  ) : (
                    <p className="text-[0.6875rem] text-[#AAAAAA]">Pay at salon, no deposit required.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
