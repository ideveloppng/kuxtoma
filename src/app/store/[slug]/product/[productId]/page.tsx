import type { Metadata } from 'next';
import ProductPageClient from './ProductPageClient';
import { getAdminDb } from '../../../../../../config/firebase-admin';
import { formatCurrency } from '../../../../../lib/firestore';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.vercel.app';

export async function generateMetadata(
  { params }: { params: { slug: string; productId: string } }
): Promise<Metadata> {
  try {
    const db = getAdminDb();

    const storeSnap = await db.collection('stores')
      .where('slug', '==', params.slug)
      .limit(1)
      .get();

    if (storeSnap.empty) return { title: 'Product not found' };

    const storeDoc  = storeSnap.docs[0];
    const store     = storeDoc.data();
    const productSnap = await db
      .collection('stores')
      .doc(storeDoc.id)
      .collection('products')
      .doc(params.productId)
      .get();

    if (!productSnap.exists) return { title: store.name };

    const product     = productSnap.data()!;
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
        siteName: store.name,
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
  } catch {
    return { title: 'Kuxtoma' };
  }
}

export default function ProductPage() {
  return <ProductPageClient />;
}
