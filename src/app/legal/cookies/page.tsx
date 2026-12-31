import LegalPage from '../../../components/home/LegalPage';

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
    <LegalPage
      here="/legal/cookies"
      title="Cookie Policy"
      effective="1 June 2025"
      updated="1 July 2026"
      sections={[...SECTIONS.slice(0, 2), { title: 'Cookies We Use', cards: COOKIE_TYPES }, ...SECTIONS.slice(2)]}
      email="privacy@kuxtoma.com"
      links={[['Privacy Policy', '/legal/privacy'], ['Terms of Service', '/legal/terms']]}
    />
  );
}
