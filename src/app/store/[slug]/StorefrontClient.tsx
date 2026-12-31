'use client';

import Fashion from './_templates/Fashion';
import OnlineStore from './_templates/OnlineStore';
import Restaurant from './_templates/Restaurant';
import Salon from './_templates/Salon';
import { useStore } from './layout';

export default function StorefrontPage() {
  const { store } = useStore();
  if (store?.storeType === 'fashion') return <Fashion />;
  if (store?.storeType === 'salon') return <Salon />;
  if (store?.storeType === 'restaurant') return <Restaurant />;
  return <OnlineStore />;
}
