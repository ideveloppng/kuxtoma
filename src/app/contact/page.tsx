import type { Metadata } from 'next';
import ContactClient from './ContactClient';

export const metadata: Metadata = {
  title: 'Contact Us | Kuxtoma',
  description: 'Have a question about Kuxtoma? Reach our team for vendor support, billing enquiries, technical issues, or partnership opportunities. We respond within 24 hours.',
  openGraph: {
    title: 'Contact Kuxtoma',
    description: 'Have a question? Reach our team for vendor support, billing enquiries, or technical issues. We respond within 24 hours.',
    url: 'https://kuxtoma.com/contact',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Contact Kuxtoma' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact Kuxtoma',
    description: 'Have a question? Reach our team for vendor support, billing enquiries, or technical issues. We respond within 24 hours.',
  },
};

export default function ContactPage() {
  return <ContactClient />;
}
