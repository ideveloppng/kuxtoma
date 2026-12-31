export interface HomeItem { name: string; price: number; image: string }
export interface HomeStore { name: string; slug: string; logo: string | null; count: number; from: number; items: HomeItem[] }
export interface HomeStores { cards: HomeStore[]; names: { name: string; slug: string }[] }

export interface RawStore {
  name?: string; slug?: string; logoUrl?: string;
  items: { name?: string; price?: number; basePrice?: number; salePrice?: number; imageUrls?: string[]; imageUrl?: string; isFeatured?: boolean }[];
}

const MAX_CARDS = 12;

/** `names` is every store with products. `cards` are those with at least two photographed products to show. */
export function pickHomeStores(raw: RawStore[]): HomeStores {
  const stores = raw
    .filter((s) => s.name?.trim() && s.slug && s.items.length > 0)
    .map((s) => {
      const items = s.items
        .map((i) => ({ name: (i.name ?? '').trim(), price: i.salePrice || i.price || i.basePrice || 0, image: i.imageUrls?.[0] || i.imageUrl || '', featured: !!i.isFeatured }))
        .filter((i) => i.name && i.price > 0);
      const shown = items.filter((i) => i.image).sort((a, b) => Number(b.featured) - Number(a.featured));
      return {
        name: s.name!.trim(), slug: s.slug!, logo: s.logoUrl || null, count: items.length, photos: shown.length,
        from: Math.min(...items.map((i) => i.price)),
        items: shown.slice(0, 3).map(({ name, price, image }) => ({ name, price, image })),
      };
    })
    .filter((s) => s.count > 0)
    .sort((a, b) => b.photos - a.photos || b.count - a.count);

  return {
    cards: stores.filter((s) => s.photos > 1).slice(0, MAX_CARDS).map(({ photos, ...s }) => s),
    names: stores.map(({ name, slug }) => ({ name, slug })),
  };
}
