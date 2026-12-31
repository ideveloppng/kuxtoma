'use client';

import FashionStorefront from './FashionStorefront';
import RestaurantStorefront from './RestaurantStorefront';
import SalonStorefront from './SalonStorefront';
import OnlineStore from './_templates/OnlineStore';
import { useStore } from './layout';

export default function StorefrontPage() {
  const { store } = useStore();
  if (store?.storeType === 'fashion') return <FashionStorefront />;
  if (store?.storeType === 'salon') return <SalonStorefront />;
  if (store?.storeType === 'restaurant') return <RestaurantStorefront />;
  return <OnlineStore />;
}
