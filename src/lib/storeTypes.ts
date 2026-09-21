// Single source of truth for business-type metadata. Keep in sync with
// packages/core/storeTypes.ts (the web app doesn't import @kuxtoma/core).
import type { StoreType, StoreSection } from './types';

export interface StoreTypeConfig {
  value: StoreType;
  label: string;
  desc: string;
  /** Singular noun for a sellable item, used in confirmation copy. */
  noun: string;
  /** True when the type sells from the shared `products` collection. */
  usesProducts: boolean;
}

export const STORE_TYPES: StoreTypeConfig[] = [
  { value: 'storefront', label: 'Online Store',     noun: 'product', usesProducts: true,
    desc: 'Sell physical products, manage inventory, and process orders with delivery.' },
  { value: 'restaurant', label: 'Restaurant',       noun: 'menu item', usesProducts: true,
    desc: 'Sell food online: menu, add-ons, opening hours, pickup or delivery, and scheduled orders.' },
  { value: 'fashion',    label: 'Fashion Designer', noun: 'style', usesProducts: false,
    desc: 'Custom-made clothing: styles, fabrics, measurements, and bespoke orders.' },
  { value: 'salon',      label: 'Salon / Spa',      noun: 'service', usesProducts: false,
    desc: 'Appointment-based services: working hours, time slots, and bookings.' },
];

export function getStoreTypeConfig(type?: StoreType): StoreTypeConfig {
  return STORE_TYPES.find((t) => t.value === type) ?? STORE_TYPES[0];
}

const GENERAL_CATEGORIES = [
  'Fashion & Apparel', 'Electronics', 'Food & Beverages', 'Health & Beauty',
  'Home & Garden', 'Sports & Outdoors', 'Books & Education', 'Arts & Crafts', 'Other',
];

const RESTAURANT_CATEGORIES = [
  'Restaurant', 'Fast Food', 'Cafe & Coffee', 'Bakery & Pastries', 'Bar & Lounge',
  'Street Food & Grills', 'Catering', 'Home Kitchen', 'Other',
];

/** Business-category options shown on the store profile, per business type. */
export function getBusinessCategories(type?: StoreType): string[] {
  return type === 'restaurant' ? RESTAURANT_CATEGORIES : GENERAL_CATEGORIES;
}

function mkId() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

export function buildDefaultSections(storeType: StoreType): StoreSection[] {
  if (storeType === 'fashion') {
    return [
      { id: mkId(), title: 'Featured Styles', type: 'featured_styles', limit: 8 },
      { id: mkId(), title: 'New Styles',      type: 'new_styles',      limit: 8 },
      { id: mkId(), title: 'On Sale',         type: 'on_sale_styles',  limit: 8 },
    ];
  }
  if (storeType === 'salon') {
    return [
      { id: mkId(), title: 'Featured Services', type: 'featured_services', limit: 8 },
      { id: mkId(), title: 'New Services',      type: 'new_services',      limit: 8 },
      { id: mkId(), title: 'On Sale',           type: 'on_sale_services',  limit: 8 },
    ];
  }
  if (storeType === 'restaurant') {
    return [
      { id: mkId(), title: 'Popular Items',     type: 'featured',     limit: 8 },
      { id: mkId(), title: 'New on the Menu',   type: 'new_arrivals', limit: 8 },
      { id: mkId(), title: 'Deals',             type: 'on_sale',      limit: 8 },
    ];
  }
  return [
    { id: mkId(), title: 'New Arrivals',      type: 'new_arrivals', limit: 8 },
    { id: mkId(), title: 'Featured Products', type: 'featured',     limit: 8 },
    { id: mkId(), title: 'On Sale',           type: 'on_sale',      limit: 8 },
    { id: mkId(), title: 'Best Sellers',      type: 'best_sellers', limit: 8 },
  ];
}
