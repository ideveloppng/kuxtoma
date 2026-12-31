'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Input, Textarea } from '../../components/Input';
import Button from '../../components/Button';
import Icon from '../../components/home/Icon';
import SiteFrame from '../../components/home/SiteFrame';
import toast from 'react-hot-toast';
import { getPlatformPaymentConfig } from '../../lib/firestore';
import type { PlatformPaymentConfig } from '../../lib/types';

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
    config?.contactEmail && { label: 'Email', value: config.contactEmail, href: `mailto:${config.contactEmail}` },
    config?.contactPhone && { label: 'Phone', value: config.contactPhone, href: `tel:${config.contactPhone.replace(/[^+\d]/g, '')}` },
    config?.contactAddress && { label: 'Location', value: config.contactAddress },
  ].filter(Boolean) as { label: string; value: string; href?: string }[];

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
    <SiteFrame here="/contact">
      <section className="k-night k-contact">
        <div className="k-wrap k-contact-grid">
          <div>
            <h1 className="k-h1">Get in touch.</h1>
            <p className="k-lede">Have a question about the platform, vendor onboarding, or a technical issue? We typically respond within 24 hours.</p>
            {contactItems.length > 0 && (
              <dl className="k-contact-list">
                {contactItems.map((item) => (
                  <div key={item.label}><dt>{item.label}</dt><dd>{item.href ? <a href={item.href}>{item.value}</a> : item.value}</dd></div>
                ))}
              </dl>
            )}
            <ul className="k-contact-links">
              {[['Open a store', '/vendor/register'], ['Common questions', '/#faq'], ['Terms of Service', '/legal/terms']].map(([label, href]) => (
                <li key={label}><Link href={href}>{label} <Icon name="arrow" size={18} /></Link></li>
              ))}
            </ul>
          </div>

          <div className="k-card-form">
            {sent ? (
              <div className="k-sent" role="status">
                <span><Icon name="check" size={34} width={2.2} /></span>
                <h2 className="k-h2">Message received.</h2>
                <p>Thanks for reaching out. A member of our team will respond to <strong>{form.email}</strong> within 24 hours.</p>
                <button type="button" className="k-btn k-btn-line" onClick={() => { setSent(false); setForm({ name: '', email: '', subject: '', message: '' }); }}>Send another message</button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="k-form">
                <h2 className="k-h3">Send a message</h2>
                <div className="k-form-pair">
                  <Input label="Full name" required placeholder="Jane Doe" autoComplete="name" value={form.name} onChange={(e) => set('name', e.target.value)} />
                  <Input label="Email address" type="email" required placeholder="you@example.com" autoComplete="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
                </div>
                <div className="field flex flex-col gap-1.5">
                  <label htmlFor="contact-subject" className="field-label">Subject</label>
                  <select id="contact-subject" className="field-input" value={form.subject} onChange={(e) => set('subject', e.target.value)}>
                    <option value="">Select a subject</option>
                    {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <Textarea label="Message" required placeholder="Describe your question or issue" value={form.message} onChange={(e) => set('message', e.target.value)} rows={5} />
                <Button type="submit" size="lg" loading={sending} arrow className="w-full">Send message</Button>
                <p className="k-form-small">We respond within 24 hours, Monday to Friday.</p>
              </form>
            )}
          </div>
        </div>
      </section>
    </SiteFrame>
  );
}
