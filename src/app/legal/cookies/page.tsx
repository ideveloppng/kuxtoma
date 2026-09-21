import Link from 'next/link';
import SiteHeader from '../../../components/SiteHeader';

export const metadata = { title: 'Cookie Policy | Kuxtoma' };

const COOKIE_TYPES = [
  {
    name: 'Strictly Necessary',
    required: true,
    examples: ['__session', 'firebase-auth-token', 'csrf-token'],
    desc: 'These cookies are required for the platform to function. They enable core features such as authentication, session management, and security. They cannot be disabled.',
  },
  {
    name: 'Functional',
    required: false,
    examples: ['cart-{storeId}', 'preferred-language'],
    desc: 'These cookies remember your preferences and personalise your experience. For example, your shopping cart is persisted in localStorage using a key scoped to each vendor\'s store. Disabling these may affect functionality.',
  },
  {
    name: 'Analytics',
    required: false,
    examples: ['_ga', '_ga_*'],
    desc: 'We may use analytics cookies (such as Google Analytics) to understand how visitors use the platform. All data collected is aggregated and anonymised. These are not currently active on the platform.',
  },
  {
    name: 'Third-Party',
    required: false,
    examples: ['Paystack session', 'Stripe session'],
    desc: 'When you complete a payment via Paystack or Stripe, those providers may set their own cookies governed by their respective privacy policies. We have no control over these cookies.',
  },
];

const SECTIONS = [
  {
    title: 'What Are Cookies?',
    body: 'Cookies are small text files placed on your device when you visit a website. They help websites remember information about your visit, making it easier to visit the site again and making the site more useful to you.',
  },
  {
    title: 'How We Use Cookies',
    body: 'Kuxtoma uses a minimal set of cookies. We do not use cookies to track you across third-party websites or to serve targeted advertising. Our cookies are limited to what is necessary to operate the platform and provide a functional shopping experience.',
  },
  {
    title: 'Managing Cookies',
    body: 'You can control and delete cookies through your browser settings. However, disabling strictly necessary cookies will prevent you from logging in and using core platform features. Instructions for managing cookies in common browsers: Chrome: Settings → Privacy and Security → Cookies. Firefox: Options → Privacy & Security → Cookies. Safari: Preferences → Privacy → Manage Website Data.',
  },
  {
    title: 'localStorage',
    body: 'In addition to cookies, we use the browser\'s localStorage API to persist your shopping cart data (keyed by store ID). This data stays on your device only and is never transmitted to our servers. You can clear it at any time by clearing your browser\'s site data.',
  },
  {
    title: 'Updates to This Policy',
    body: 'We may update this Cookie Policy from time to time. Material changes will be communicated via email or a notice on the platform.',
  },
];

export default function CookiesPage() {
  return (
    <div className="min-h-screen bg-soft flex flex-col">
      <SiteHeader lightBg />

      <div className="max-w-3xl mx-auto w-full px-8 lg:px-0 pt-12 sm:pt-16 pb-16">
        <div className="mb-12">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-3">Legal</p>
          <h1 className="text-4xl font-bold tracking-tighter text-ink mb-4">Cookie Policy</h1>
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted">Effective date: 1 June 2025</p>
            <span className="text-muted">·</span>
            <p className="text-sm text-muted">Last updated: 1 July 2026</p>
          </div>
        </div>

        {/* General sections */}
        <div className="space-y-0 border border-hairline mb-8">
          {SECTIONS.slice(0, 2).map((s, i) => (
            <div key={i} className="px-8 py-8 border-b border-hairline bg-page">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-ink mb-3">{s.title}</h2>
              <p className="text-sm text-muted leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        {/* Cookie types table */}
        <div className="mb-8">
          <div className="border border-hairline bg-page">
            <div className="px-6 py-4 border-b border-hairline">
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink">Cookies We Use</p>
            </div>
            <div className="divide-y divide-hairline">
              {COOKIE_TYPES.map((type) => (
                <div key={type.name} className="px-6 py-6">
                  <div className="flex items-center gap-3 mb-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink">{type.name}</p>
                    <span className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest ${
                      type.required
                        ? 'bg-accent text-white'
                        : 'border border-hairline text-muted'
                    }`}>
                      {type.required ? 'Required' : 'Optional'}
                    </span>
                  </div>
                  <p className="text-sm text-muted leading-relaxed mb-3">{type.desc}</p>
                  <div className="flex flex-wrap gap-2">
                    {type.examples.map((ex) => (
                      <span key={ex} className="px-2 py-1 border border-hairline text-[10px] font-mono text-muted bg-soft">
                        {ex}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Remaining sections */}
        <div className="space-y-0 border border-hairline mb-8">
          {SECTIONS.slice(2).map((s, i) => (
            <div key={i} className={`px-8 py-8 bg-page ${i !== SECTIONS.slice(2).length - 1 ? 'border-b border-hairline' : ''}`}>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-ink mb-3">{s.title}</h2>
              <p className="text-sm text-muted leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        <div className="border border-hairline bg-page px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-sm text-muted">Questions? Email <strong className="text-ink">privacy@kuxtoma.com</strong></p>
          <div className="flex items-center gap-4">
            <Link href="/legal/privacy" className="text-[10px] font-bold uppercase tracking-widest text-muted hover:text-ink transition-colors">Privacy →</Link>
            <Link href="/legal/terms" className="text-[10px] font-bold uppercase tracking-widest text-muted hover:text-ink transition-colors">Terms →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
