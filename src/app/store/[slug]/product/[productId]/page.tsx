import { cache } from 'react';
import type { Metadata } from 'next';
import ProductPageClient from './ProductPageClient';
import { getAdminDb } from '../../../../../../config/firebase-admin';
import { formatCurrency } from '../../../../../lib/firestore';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

// cache() deduplicates this Firestore call within a single render —
// both generateMetadata and the page component share the same result.
const fetchProduct = cache(async (slug: string, productId: string) => {
  try {
    const db = getAdminDb();

    const storeSnap = await db.collection('stores').where('slug', '==', slug).limit(1).get();
    if (storeSnap.empty) return null;

    const storeDoc    = storeSnap.docs[0];
    const store       = storeDoc.data();
    const productSnap = await db
      .collection('stores').doc(storeDoc.id)
      .collection('products').doc(productId)
      .get();

    if (!productSnap.exists) return null;

    const product = productSnap.data()!;
    return { store, product, storeId: storeDoc.id };
  } catch {
    return null;
  }
});

export async function generateMetadata(
  { params }: { params: { slug: string; productId: string } }
): Promise<Metadata> {
  const data = await fetchProduct(params.slug, params.productId);
  if (!data) return { title: 'Product not found' };

  const { store, product } = data;
  const title       = `${product.name} — ${store.name}`;
  const rawDesc     = product.description || '';
  const description = rawDesc
    ? `${rawDesc.slice(0, 120)} — ${formatCurrency(product.price)}`
    : `Buy ${product.name} from ${store.name} for ${formatCurrency(product.price)}.`;
  const image = product.imageUrls?.[0] || store.logoUrl || null;
  const url   = `${BASE_URL}/store/${params.slug}/product/${params.productId}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url,
      siteName: 'Kuxtoma',
      type: 'website',
      ...(image ? { images: [{ url: image, alt: product.name }] } : {}),
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function ProductPage(
  { params }: { params: { slug: string; productId: string } }
) {
  const data = await fetchProduct(params.slug, params.productId);

  const jsonLd = data ? {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: data.product.name,
    description: data.product.description || undefined,
    image: data.product.imageUrls ?? [],
    brand: { '@type': 'Brand', name: data.store.name },
    url: `${BASE_URL}/store/${params.slug}/product/${params.productId}`,
    offers: {
      '@type': 'Offer',
      price: data.product.price,
      priceCurrency: 'NGN',
      availability: (data.product.stock ?? 1) > 0
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      url: `${BASE_URL}/store/${params.slug}/product/${params.productId}`,
      seller: { '@type': 'Organization', name: data.store.name },
    },
  } : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <ProductPageClient />
    </>
  );
}
