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
