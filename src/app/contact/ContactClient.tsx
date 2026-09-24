'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Input, Textarea } from '../../components/Input';
import Button from '../../components/Button';
import SiteHeader from '../../components/SiteHeader';
import toast from 'react-hot-toast';
import { getPlatformPaymentConfig } from '../../lib/firestore';
import type { PlatformPaymentConfig } from '../../lib/types';

const EASE = [0.22, 1, 0.36, 1] as const;

const SUBJECTS = [
  'General Enquiry',
  'Vendor Support',
  'Billing & Payments',
  'Technical Issue',
  'Partnership',
  'Other',
];

export default function ContactClient() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [config, setConfig] = useState<PlatformPaymentConfig | null>(null);

  useEffect(() => {
    getPlatformPaymentConfig().then((c) => setConfig(c)).catch(() => {});
  }, []);

  const contactItems = [
    config?.contactEmail && { label: 'Email', value: config.contactEmail },
    config?.contactPhone && { label: 'Phone', value: config.contactPhone },
    config?.contactAddress && { label: 'Location', value: config.contactAddress },
  ].filter(Boolean) as { label: string; value: string }[];

  function set(field: string, value: string) {
    setForm((p) => ({ ...p, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.email || !form.message) {
      toast.error('Please fill in all required fields');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error('Failed');
      setSent(true);
      toast.success("Message sent. We'll be in touch within 24 hours.");
    } catch {
      toast.error('Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-soft flex flex-col">
      {/* Nav */}
      <SiteHeader lightBg />

      <div className="flex-1 max-w-6xl mx-auto w-full px-8 lg:px-16 pt-12 sm:pt-16 pb-16">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mb-14"
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-3">Contact</p>
          <h1 className="text-4xl lg:text-5xl font-bold tracking-tighter text-ink">
            Get in touch.
          </h1>
          <p className="text-sm text-muted mt-4 max-w-md leading-relaxed">
            Have a question about the platform, vendor onboarding, or a technical issue? We typically respond within 24 hours.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-px bg-hairline">
          {/* Left: Contact info */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            className="bg-accent text-white px-8 py-10 flex flex-col justify-between"
          >
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mb-8">Contact Information</p>
              {contactItems.length > 0 ? (
                <div className="space-y-6">
                  {contactItems.map((item) => (
                    <div key={item.label}>
                      <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mb-1">{item.label}</p>
                      <p className="text-sm text-white/80">{item.value}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-white/50 leading-relaxed">
                  We&apos;re available Monday to Friday. Send us a message and we&apos;ll get back to you within 24 hours.
                </p>
              )}
            </div>

            <div className="mt-12 border-t border-white/10 pt-8 space-y-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/40 mb-4">Resources</p>
              {[['Vendor Registration', '/vendor/register'], ['Platform FAQ', '/#faq'], ['Terms of Service', '/legal/terms']].map(([label, href]) => (
                <Link
                  key={label}
                  href={href}
                  className="flex items-center justify-between py-2 border-b border-white/10 text-[10px] font-bold uppercase tracking-widest text-white/50 hover:text-white transition-colors group"
                >
                  {label}
                  <svg aria-hidden="true" className="opacity-0 transition-opacity group-hover:opacity-100" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
                </Link>
              ))}
            </div>
          </motion.div>

          {/* Right: Form */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.15, ease: EASE }}
            className="bg-page lg:col-span-2"
          >
            {sent ? (
              <div className="h-full flex flex-col items-center justify-center px-10 py-16 text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  className="w-14 h-14 bg-accent flex items-center justify-center mx-auto mb-6"
                >
                  <span className="text-white text-xl">✓</span>
                </motion.div>
                <h2 className="text-2xl font-bold tracking-tighter text-ink mb-3">Message received.</h2>
                <p className="text-sm text-muted max-w-sm leading-relaxed mb-8">
                  Thanks for reaching out. A member of our team will respond to <strong>{form.email}</strong> within 24 hours.
                </p>
                <button
                  onClick={() => { setSent(false); setForm({ name: '', email: '', subject: '', message: '' }); }}
                  className="text-[10px] font-bold uppercase tracking-widest text-muted hover:text-ink transition-colors"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="px-8 py-6 border-b border-hairline">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink">Send a Message</p>
                </div>
                <div className="px-8 py-6 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Full Name *"
                      placeholder="Jane Doe"
                      value={form.name}
                      onChange={(e) => set('name', e.target.value)}
                    />
                    <Input
                      label="Email Address *"
                      type="email"
                      placeholder="you@example.com"
                      value={form.email}
                      onChange={(e) => set('email', e.target.value)}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Subject</label>
                    <select
                      value={form.subject}
                      onChange={(e) => set('subject', e.target.value)}
                      className="w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink focus:outline-none focus:border-ink"
                    >
                      <option value="">Select a subject</option>
                      {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>

                  <Textarea
                    label="Message *"
                    placeholder="Describe your question or issue in detail..."
                    value={form.message}
                    onChange={(e) => set('message', e.target.value)}
                    rows={6}
                  />
                </div>
                <div className="px-8 py-6 border-t border-hairline flex items-center justify-between">
                  <p className="text-[11px] text-muted">We respond within 24 hours, Monday to Friday.</p>
                  <Button type="submit" loading={sending}>
                    Send Message
                  </Button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
