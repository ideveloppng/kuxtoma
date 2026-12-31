import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getProductsForStore, getActiveDiscountCodes } from '../../../../lib/firestore';
import type { DiscountCode, Product, Store, StoreSection } from '../../../../lib/types';
import { useStore, useCart, useCategories } from '../layout';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const newest = (a: Product, b: Product) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);

function pick(products: Product[], section: StoreSection): Product[] {
  const limit = section.limit ?? 8;
  if (section.type === 'new_arrivals') return [...products].sort(newest).slice(0, limit);
  if (section.type === 'best_sellers') {
    const reviewed = products.filter((p) => (p.reviewCount ?? 0) > 0).sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0));
    return (reviewed.length ? reviewed : shuffle(products)).slice(0, limit);
  }
  if (section.type === 'featured') return shuffle(products.filter((p) => p.isFeatured)).slice(0, limit);
  if (section.type === 'on_sale') return shuffle(products.filter((p) => p.salePrice !== undefined)).slice(0, limit);
  return shuffle(products.filter((p) => p.category === section.category)).slice(0, limit);
}

export interface HomeSection { id: string; title: string; items: Product[]; href: string }

export interface Storefront {
  store: Store;
  slug: string;
  products: Product[];
  /** Products with a photo, for the opening area. */
  hero: Product[];
  sections: HomeSection[];
  categories: { name: string; count: number; image?: string; href: string }[];
  codes: DiscountCode[];
  add: (p: Product) => void;
}

/** Everything the online store home page needs. Every template uses this, so they all sell the same way. */
export function useStorefront(): { loading: boolean; data: Storefront | null } {
  const slug = useParams().slug as string;
  const router = useRouter();
  const { store } = useStore();
  const { addItem } = useCart();
  const { setCategories } = useCategories();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [codes, setCodes] = useState<DiscountCode[]>([]);

  useEffect(() => {
    if (!store) return;
    getProductsForStore(store.id).then((all) => {
      const active = all.filter((p) => p.isActive);
      setProducts(active);
      setCategories(Array.from(new Set(active.map((p) => p.category).filter(Boolean))) as string[]);
    });
    getActiveDiscountCodes(store.id).then(setCodes).catch(() => {});
  }, [store, setCategories]);

  const view = useMemo(() => {
    const list: Product[] = products ?? [];
    const shop = `/${slug}/shop`;
    const chosen = store?.sections ?? [];
    const sections: HomeSection[] = chosen
      .map((s) => ({
        id: s.id, title: s.title, items: pick(list, s),
        href: s.type === 'new_arrivals' ? `${shop}?sort=newest` : s.type === 'category' && s.category ? `${shop}?category=${encodeURIComponent(s.category)}` : shop,
      }))
      .filter((s) => s.items.length > 0);
    const featured = list.filter((p) => p.isFeatured);
    if (featured.length && !chosen.some((s) => s.type === 'featured')) {
      sections.unshift({ id: 'auto-featured', title: 'Featured products', items: shuffle(featured).slice(0, 8), href: shop });
    }
    if (!sections.length && list.length) {
      sections.push({ id: 'auto-all', title: 'Our products', items: [...list].sort(newest).slice(0, 12), href: shop });
    }
    const names = Array.from(new Set(list.map((p) => p.category).filter(Boolean))) as string[];
    return {
      sections,
      // The products a vendor marks as featured lead, then the newest
      hero: list.filter((p) => p.imageUrls[0] && p.stock !== 0).sort((a, b) => Number(!!b.isFeatured) - Number(!!a.isFeatured) || newest(a, b)).slice(0, 6),
      categories: names.map((name) => {
        const inside = list.filter((p) => p.category === name);
        return { name, count: inside.length, image: inside.find((p) => p.imageUrls[0])?.imageUrls[0], href: `${shop}?category=${encodeURIComponent(name)}` };
      }),
    };
  }, [products, store?.sections, slug]);

  function add(p: Product) {
    if ((p.variants?.length ?? 0) > 0) { router.push(`/${slug}/product/${p.id}`); return; }
    addItem({ productId: p.id, name: p.name, price: p.salePrice ?? p.price, imageUrl: p.imageUrls[0], stock: p.stock });
  }

  if (!store || !products) return { loading: true, data: null };
  return { loading: false, data: { store, slug, products, codes, add, ...view } };
}
