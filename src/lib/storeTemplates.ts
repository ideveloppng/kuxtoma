// The website designs a vendor can choose from, per store type. The first one is the default.
import type { Store, StoreType } from './types';

export interface StoreTemplate {
  id: string;
  name: string;
  /** One line on the look. */
  desc: string;
  /** Who it suits. */
  bestFor: string;
}

export const STORE_TEMPLATES: Partial<Record<StoreType, StoreTemplate[]>> = {
  storefront: [
    { id: 'classic', name: 'Classic', desc: 'Big product photos in black and white.', bestFor: 'Any shop' },
    { id: 'studio',  name: 'Studio',  desc: 'Warm, quiet pages with tall photos.', bestFor: 'Small collections' },
    { id: 'market',  name: 'Market',  desc: 'Search first, with more products on every screen.', bestFor: 'Large catalogues' },
  ],
  restaurant: [
    { id: 'counter', name: 'Counter', desc: 'The menu, the dishes and the order on one screen.', bestFor: 'Delivery and takeaway' },
    { id: 'table',   name: 'Table',   desc: 'A dark page with the menu set like a printed card.', bestFor: 'Evening dining' },
    { id: 'street',  name: 'Street',  desc: 'Poster lettering and big blocks to tap.', bestFor: 'Burgers, grills and quick food' },
  ],
  salon: [
    { id: 'parlour', name: 'Parlour', desc: 'A booking desk at the top, with your opening week.', bestFor: 'Hair and full-service salons' },
    { id: 'ritual',  name: 'Ritual',  desc: 'A calm page with an arched photo and a price list.', bestFor: 'Spas and skin care' },
    { id: 'gloss',   name: 'Gloss',   desc: 'Photo panels that open one after another.', bestFor: 'Nails, make-up and barbers' },
  ],
  fashion: [
    { id: 'atelier', name: 'Atelier', desc: 'An order ticket beside each style, for made-to-measure work.', bestFor: 'Tailors and bridal' },
    { id: 'runway',  name: 'Runway',  desc: 'Numbered looks on a plain white page.', bestFor: 'Labels with collections' },
    { id: 'folio',   name: 'Folio',   desc: 'Two-page spreads, laid out like a magazine.', bestFor: 'Photo-led brands' },
  ],
};

export function getStoreTemplates(type?: StoreType): StoreTemplate[] {
  return STORE_TEMPLATES[type ?? 'storefront'] ?? [];
}

/** The template to show: the one being previewed, else the saved one, else the first for the store type. */
export function resolveTemplate(store: Pick<Store, 'storeType' | 'template'> | null, preview?: string | null): string {
  const list = getStoreTemplates(store?.storeType);
  const has = (id?: string | null) => !!id && list.some((t) => t.id === id);
  return (has(preview) ? preview : has(store?.template) ? store?.template : list[0]?.id) || 'classic';
}
