import type { Product } from './types';

/** Same number at which shoppers start to see "X left" on a store page. */
export const LOW_STOCK = 5;

export type StockState = 'ok' | 'low' | 'out';

/** How many options (such as one size) have run out. */
export function optionsOut(product: Product): number {
  return (product.variants ?? []).filter((v) => v.stock <= 0).length;
}

/** Whether a product on sale needs restocking. Hidden products are left out. */
export function stockState(product: Product): StockState {
  if (!product.isActive) return 'ok';
  if (product.isSoldOut) return 'out';
  if (product.trackStock === false) return 'ok';
  if (product.stock <= 0) return 'out';
  if (product.stock <= LOW_STOCK || optionsOut(product) > 0) return 'low';
  return 'ok';
}
