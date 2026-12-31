import { unstable_cache } from 'next/cache';
import { getAdminDb } from '../../config/firebase-admin';
import { pickHomeStores, type HomeStores, type RawStore } from './homeStoresPick';

/**
 * Real stores for the home page: approved ones that have active products.
 *
 * Server only, and only the named fields are read. A store record also holds bank details and payment secret keys,
 * so never pass a whole store to the page.
 */
async function read(): Promise<HomeStores> {
  const db = getAdminDb();
  const stores = await db.collection('stores').where('status', '==', 'approved').select('name', 'slug', 'storeType', 'logoUrl').get();

  const raw = await Promise.all(stores.docs.map(async (doc): Promise<RawStore> => {
    const s = doc.data();
    const from = s.storeType === 'fashion' ? 'fashionStyles' : s.storeType === 'salon' ? 'salonServices' : 'products';
    const items = await doc.ref.collection(from).where('isActive', '==', true)
      .select('name', 'price', 'basePrice', 'salePrice', 'imageUrls', 'imageUrl', 'isFeatured').limit(60).get();
    return { name: s.name, slug: s.slug, logoUrl: s.logoUrl, items: items.docs.map((d) => d.data()) };
  }));

  return pickHomeStores(raw);
}

// Kept for an hour, so a visit does not mean a trip to the database. The root layout is force-dynamic, which can make
// Next skip its own cache, so the list is also remembered here.
const HOUR = 3600;
const cached = unstable_cache(read, ['home-stores'], { revalidate: HOUR });
let kept: { at: number; stores: HomeStores } | null = null;

export async function getHomeStores(): Promise<HomeStores> {
  if (kept && Date.now() - kept.at < HOUR * 1000) return kept.stores;
  try {
    const stores = await cached();
    kept = { at: Date.now(), stores };
    return stores;
  } catch (e) {
    // The page still works without the cards. Nothing made up is shown in their place.
    console.error('[getHomeStores]', e);
    return kept?.stores ?? { cards: [], names: [] };
  }
}
