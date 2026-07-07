import Link from 'next/link';
import SiteHeader from '../../../components/SiteHeader';

export const metadata = { title: 'Privacy Policy — Kuxtoma' };

const SECTIONS = [
  {
    title: '1. Information We Collect',
    body: [
      'We collect information you provide directly when you register as a vendor, create a customer account, or contact us. This includes your name, email address, phone number, business details, and payment configuration (stored encrypted).',
      'When you use the platform we automatically collect certain technical information including your IP address, browser type, device identifiers, pages visited, and the time and date of your visit.',
      'Vendors who configure payment gateways (Paystack, Stripe) provide API keys which are stored encrypted and used solely to process transactions on their behalf.',
    ],
  },
  {
    title: '2. How We Use Your Information',
    body: [
      'To create and manage your account and verify your identity.',
      'To facilitate transactions between vendors and customers, including processing payments and sending order confirmations.',
      'To notify vendors of new orders, payment confirmations, and account status changes.',
      'To provide customer support and respond to your enquiries.',
      'To improve the platform by analysing usage patterns and performance metrics. All analytics data is aggregated and anonymised.',
      'To comply with legal obligations and prevent fraud or abuse.',
    ],
  },
  {
    title: '3. Data Sharing',
    body: [
      'We do not sell your personal data to third parties.',
      'We share necessary order and shipping information between customers and the specific vendors they transact with. Vendor data is never shared with other vendors.',
      'We engage trusted third-party service providers (Firebase/Google Cloud for infrastructure, Paystack/Stripe for payment processing) who are contractually bound to handle data securely.',
      'We may disclose information to law enforcement or regulatory authorities when required by law.',
    ],
  },
  {
    title: '4. Data Retention',
    body: [
      'We retain your account information for as long as your account is active.',
      'Order and transaction records are retained for a minimum of 7 years to comply with financial and tax regulations.',
      'You may request deletion of your account at any time. Upon deletion, personal identifiable information is removed; aggregated transaction records may be retained for legal compliance.',
    ],
  },
  {
    title: '5. Security',
    body: [
      'We use industry-standard security measures including TLS encryption for data in transit, AES-256 encryption for sensitive stored data, and Firebase Security Rules to enforce strict data access controls.',
      'Payment API keys are encrypted at rest and never exposed in API responses or logs.',
      'Despite these measures, no method of transmission or storage is 100% secure. We encourage you to use strong passwords and report any suspected security issues immediately.',
    ],
  },
  {
    title: '6. Cookies',
    body: [
      'We use essential cookies to maintain your session and keep you logged in. See our Cookie Policy for full details.',
    ],
  },
  {
    title: '7. Your Rights',
    body: [
      'You have the right to access, correct, or delete your personal data.',
      'You have the right to data portability — to receive a copy of your data in a structured, machine-readable format.',
      'You may opt out of non-essential communications at any time via your account settings.',
      'To exercise any of these rights, contact us at privacy@kuxtoma.com.',
    ],
  },
  {
    title: '8. Changes to This Policy',
    body: [
      'We may update this Privacy Policy from time to time. We will notify registered users of material changes via email or a prominent notice in the platform. Continued use of the platform after changes constitutes acceptance.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F5F5F5] flex flex-col">
      <SiteHeader lightBg />

      <div className="max-w-3xl mx-auto w-full px-8 lg:px-0 pt-28 pb-16">
        {/* Header */}
        <div className="mb-12">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Legal</p>
          <h1 className="text-4xl font-bold tracking-tighter text-[#0A0A0A] mb-4">Privacy Policy</h1>
          <div className="flex items-center gap-4">
            <p className="text-sm text-[#737373]">Effective date: 1 June 2025</p>
            <span className="text-[#E5E5E5]">·</span>
            <p className="text-sm text-[#737373]">Last updated: 1 July 2026</p>
          </div>
        </div>

        <div className="border border-[#E5E5E5] bg-white px-8 py-8 mb-6">
          <p className="text-sm text-[#737373] leading-relaxed">
            Kuxtoma (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) is committed to protecting your privacy. This policy explains what personal data we collect, how we use it, and your rights as a user of our multi-vendor commerce platform.
          </p>
        </div>

        <div className="space-y-0 border border-[#E5E5E5]">
          {SECTIONS.map((section, i) => (
            <div key={i} className={`px-8 py-8 ${i !== SECTIONS.length - 1 ? 'border-b border-[#E5E5E5]' : ''}`}>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mb-4">{section.title}</h2>
              <div className="space-y-3">
                {section.body.map((para, j) => (
                  <p key={j} className="text-sm text-[#737373] leading-relaxed">{para}</p>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 border border-[#E5E5E5] bg-white px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-sm text-[#737373]">Questions? Contact us at <strong className="text-[#0A0A0A]">privacy@kuxtoma.com</strong></p>
          <div className="flex items-center gap-4">
            <Link href="/legal/terms" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">Terms →</Link>
            <Link href="/legal/cookies" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">Cookies →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
