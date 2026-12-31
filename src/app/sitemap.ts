import { MetadataRoute } from 'next';
import { getAdminDb } from '../../config/firebase-admin';

const BASE = 'https://kuxtoma.com';

// Regenerate once per day — stores and products change, but not by the minute.
export const revalidate = 86400;

const STATIC: MetadataRoute.Sitemap = [
  { url: BASE,                                changeFrequency: 'weekly',  priority: 1.0 },
  { url: `${BASE}/contact`,                   changeFrequency: 'monthly', priority: 0.5 },
  { url: `${BASE}/partners`,                  changeFrequency: 'monthly', priority: 0.7 },
  { url: `${BASE}/partners/agreement`,        changeFrequency: 'yearly',  priority: 0.3 },
  { url: `${BASE}/vendor/register`,           changeFrequency: 'monthly', priority: 0.8 },
  { url: `${BASE}/influencer/register`,       changeFrequency: 'monthly', priority: 0.6 },
  { url: `${BASE}/legal/privacy`,             changeFrequency: 'yearly',  priority: 0.2 },
  { url: `${BASE}/legal/terms`,               changeFrequency: 'yearly',  priority: 0.2 },
  { url: `${BASE}/legal/cookies`,             changeFrequency: 'yearly',  priority: 0.2 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const db = getAdminDb();

    const storesSnap = await db
      .collection('stores')
      .where('status', '==', 'approved')
      .get();

    const dynamic: MetadataRoute.Sitemap = [];

    for (const storeDoc of storesSnap.docs) {
      const store  = storeDoc.data();
      const slug   = store.slug as string | undefined;
      if (!slug) continue;

      const storeBase  = `${BASE}/store/${slug}`;
      const storeDate  = (store.updatedAt as { toDate?: () => Date } | undefined)?.toDate?.() ?? new Date();

      dynamic.push(
        { url: storeBase,               changeFrequency: 'weekly', priority: 0.7, lastModified: storeDate },
        { url: `${storeBase}/shop`,     changeFrequency: 'daily',  priority: 0.8, lastModified: storeDate },
      );

      // Include individual product pages
      try {
        const productsSnap = await db
          .collection('stores')
          .doc(storeDoc.id)
          .collection('products')
          .get();

        for (const productDoc of productsSnap.docs) {
          const productDate =
            (productDoc.data().updatedAt as { toDate?: () => Date } | undefined)?.toDate?.() ?? storeDate;
          dynamic.push({
            url:             `${storeBase}/product/${productDoc.id}`,
            changeFrequency: 'weekly',
            priority:        0.6,
            lastModified:    productDate,
          });
        }
      } catch {
        // Skip products for this store if the subcollection is unavailable
      }
    }

    return [...STATIC, ...dynamic];
  } catch {
    // Fall back to static routes if Firestore is unavailable during build
    return STATIC;
  }
}
