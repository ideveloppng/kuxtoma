import { Suspense } from 'react';
import type { Metadata } from 'next';
import ShopClient from './ShopClient';
import { getAdminDb } from '../../../../../config/firebase-admin';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

export async function generateMetadata(
  { params }: { params: { slug: string } }
): Promise<Metadata> {
  try {
    const db = getAdminDb();
    const snap = await db.collection('stores').where('slug', '==', params.slug).limit(1).get();
    if (snap.empty) return { title: 'Shop' };
    const store = snap.docs[0].data();
    const title = `Shop, ${store.name}`;
    const description = `Browse all products from ${store.name}.`;
    return {
      title,
      description,
      openGraph: {
        title, description,
        url: `${BASE_URL}/${params.slug}/shop`,
        siteName: 'Kuxtoma',
        type: 'website',
      },
    };
  } catch {
    return { title: 'Shop' };
  }
}

export default function ShopPage() {
  return <Suspense fallback={null}><ShopClient /></Suspense>;
}
