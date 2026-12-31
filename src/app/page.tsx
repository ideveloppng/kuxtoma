import HomePage from '../components/home/HomePage';
import { getHomeStores } from '../lib/homeStores';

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

// Made again at most once an hour, so new stores appear without a new release.
export const revalidate = 3600;

export default async function Page() {
  const stores = await getHomeStores();
  // A different store opens in the middle each day, so everyone gets a turn.
  const start = stores.cards.length ? Math.floor(Date.now() / 86400000) % stores.cards.length : 0;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT) }} />
      <HomePage stores={stores} start={start} />
    </>
  );
}
