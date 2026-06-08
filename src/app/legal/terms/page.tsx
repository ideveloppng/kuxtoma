import Link from 'next/link';
import SiteHeader from '../../../components/SiteHeader';

export const metadata = { title: 'Terms of Service — Kuxtoma' };

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    body: [
      'By accessing or using the Kuxtoma platform — whether as a visitor, vendor, or customer — you agree to be bound by these Terms of Service and all applicable laws and regulations.',
      'If you do not agree with any part of these terms, you may not use the platform. We reserve the right to update these terms at any time with reasonable notice.',
    ],
  },
  {
    title: '2. Platform Overview',
    body: [
      'Kuxtoma is a multi-vendor commerce platform that enables vendors to create and operate digital storefronts and enables customers to discover and purchase products from those storefronts.',
      'Kuxtoma acts as a technology intermediary only. We are not a party to transactions between vendors and customers. Each vendor is an independent seller responsible for their own products, fulfilment, and customer service.',
    ],
  },
  {
    title: '3. Vendor Accounts',
    body: [
      'To become a vendor, you must submit an application with accurate business information. Applications are reviewed by the platform admin and approval is at our sole discretion.',
      'Vendors are responsible for: the accuracy and legality of their product listings; fulfilment of orders in a timely manner; compliance with all applicable consumer protection and tax laws; maintaining accurate bank or payment details.',
      'Vendors may not list counterfeit, illegal, or prohibited goods. Violation of this policy will result in immediate suspension.',
      'Vendor accounts are personal and non-transferable. You may not share login credentials.',
    ],
  },
  {
    title: '4. Customer Accounts',
    body: [
      'Customers register within the context of a specific vendor\'s storefront. Your account is linked to that vendor\'s store.',
      'You are responsible for maintaining the confidentiality of your login credentials and for all activity that occurs under your account.',
      'You must provide accurate information at checkout including a valid shipping address.',
    ],
  },
  {
    title: '5. Transactions & Payments',
    body: [
      'All prices displayed on vendor storefronts are set by the vendors themselves. Kuxtoma does not control pricing.',
      'For bank transfer payments, the transaction is between the customer and the vendor. Kuxtoma facilitates the receipt upload and verification workflow but does not hold or process funds.',
      'For online payments (Paystack/Stripe), payments are processed by the respective payment processor under their own terms. Kuxtoma is not responsible for payment processor failures or disputes.',
      'Refunds and disputes are handled directly between the vendor and customer. Kuxtoma may assist in mediation but is not liable for the outcome of any transaction dispute.',
    ],
  },
  {
    title: '6. Prohibited Conduct',
    body: [
      'You may not use the platform to: post false or misleading information; engage in fraudulent transactions; attempt to gain unauthorised access to other accounts or systems; scrape or harvest data from the platform; violate any applicable law or regulation.',
      'Vendors may not manipulate reviews, create fictitious orders, or misrepresent product availability.',
    ],
  },
  {
    title: '7. Intellectual Property',
    body: [
      'The Kuxtoma brand, logo, and platform software are our intellectual property. You may not copy, modify, or distribute them without written permission.',
      'Vendors retain ownership of their product images and content. By uploading content, you grant Kuxtoma a non-exclusive licence to display that content on the platform for the purpose of operating the service.',
    ],
  },
  {
    title: '8. Limitation of Liability',
    body: [
      'Kuxtoma provides the platform on an "as is" basis. We make no warranties, express or implied, about the fitness of the platform for any particular purpose.',
      'To the maximum extent permitted by law, Kuxtoma shall not be liable for any indirect, incidental, or consequential damages arising out of your use of the platform, including but not limited to loss of revenue, data, or business opportunities.',
      'Our total liability for any claim shall not exceed the amount you paid to Kuxtoma in the three months preceding the claim.',
    ],
  },
  {
    title: '9. Termination',
    body: [
      'We reserve the right to suspend or terminate any account at any time for breach of these terms, fraudulent activity, or any reason that, in our judgement, threatens the safety or integrity of the platform.',
      'You may close your account at any time by contacting support@kuxtoma.com. Outstanding obligations (e.g. unfulfilled orders) must be resolved before account closure.',
    ],
  },
  {
    title: '10. Governing Law',
    body: [
      'These terms are governed by the laws of the Federal Republic of Nigeria. Any disputes shall be subject to the exclusive jurisdiction of the courts of Lagos State.',
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#F5F5F5] flex flex-col">
      <SiteHeader />

      <div className="max-w-3xl mx-auto w-full px-8 lg:px-0 py-16">
        <div className="mb-12">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Legal</p>
          <h1 className="text-4xl font-bold tracking-tighter text-[#0A0A0A] mb-4">Terms of Service</h1>
          <div className="flex items-center gap-4">
            <p className="text-sm text-[#737373]">Effective date: 1 June 2025</p>
            <span className="text-[#E5E5E5]">·</span>
            <p className="text-sm text-[#737373]">Last updated: 1 June 2025</p>
          </div>
        </div>

        <div className="border border-[#E5E5E5] bg-white px-8 py-8 mb-6">
          <p className="text-sm text-[#737373] leading-relaxed">
            These Terms of Service govern your use of the Kuxtoma platform. Please read them carefully before registering as a vendor, creating a customer account, or otherwise using the service.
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
          <p className="text-sm text-[#737373]">Questions? Contact us at <strong className="text-[#0A0A0A]">legal@kuxtoma.com</strong></p>
          <div className="flex items-center gap-4">
            <Link href="/legal/privacy" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">Privacy →</Link>
            <Link href="/legal/cookies" className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors">Cookies →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
