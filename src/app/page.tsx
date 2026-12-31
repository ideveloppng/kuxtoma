import HomePage from '../components/home/HomePage';

const ABOUT = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Kuxtoma',
    url: 'https://kuxtoma.com',
    logo: 'https://kuxtoma.com/logo.png',
    description: 'Multi-vendor e-commerce platform built for Nigerian businesses. Create a free online store and start selling in minutes.',
    foundingLocation: { '@type': 'Country', name: 'Nigeria' },
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', url: 'https://kuxtoma.com/contact' },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Kuxtoma',
    url: 'https://kuxtoma.com',
    description: 'Free online store platform for Nigerian vendors. Sell anything online with bank transfer and card payment support.',
  },
];

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT) }} />
      <HomePage />
    </>
  );
}
