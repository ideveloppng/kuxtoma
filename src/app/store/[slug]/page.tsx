import type { Metadata } from 'next';
import StorefrontClient from './StorefrontClient';
import { getAdminDb } from '../../../../config/firebase-admin';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.vercel.app';

export async function generateMetadata(
  { params }: { params: { slug: string } }
): Promise<Metadata> {
  try {
    const db = getAdminDb();
    const snap = await db.collection('stores')
      .where('slug', '==', params.slug)
      .limit(1)
      .get();

    if (snap.empty) return { title: 'Store not found' };

    const store = snap.docs[0].data();
    const title       = `${store.name} — Shop Online`;
    const description = store.description
      ? store.description.slice(0, 155)
      : `Discover products at ${store.name}. Shop online and get fast delivery.`;
    const image = store.bannerUrl || store.logoUrl || null;
    const url   = `${BASE_URL}/store/${params.slug}`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url,
        siteName: 'Kuxtoma',
        type: 'website',
        ...(image ? { images: [{ url: image, alt: store.name }] } : {}),
      },
      twitter: {
        card: image ? 'summary_large_image' : 'summary',
        title,
        description,
        ...(image ? { images: [image] } : {}),
      },
    };
  } catch {
    return { title: 'Kuxtoma Store' };
  }
}

export default function StorePage() {
  return <StorefrontClient />;
}
