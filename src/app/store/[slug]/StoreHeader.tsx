'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Store } from '../../../lib/types';

function Count({ n }: { n: number }) {
  return n > 0 ? <span className="n tnum">{n > 9 ? '9+' : n}</span> : null;
}

export default function StoreHeader({ store, slug, template, signedIn, saved, count, onCart }: {
  store: Store | null; slug: string; template: string; signedIn: boolean; saved: number; count: number; onCart: () => void;
}) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const searchable = !!store && (store.storeType ?? 'storefront') === 'storefront';

  const page = store?.storeType === 'salon' ? ['/services', 'Services'] : store?.storeType === 'fashion' ? ['/styles', 'Styles'] : null;
  // Salons take bookings and fashion shops take custom orders: the cart is only there if something is in it
  const mine = store?.storeType === 'salon' ? 'My bookings' : 'My orders';
  const cart = !page || count > 0;

  function search(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/${slug}/shop${q.trim() ? `?search=${encodeURIComponent(q.trim())}` : ''}`);
  }

  return (
    <header className="kt-header" data-search={searchable && template === 'market' ? '' : undefined}>
      <div className="kt-wrap">
        <Link href={`/${slug}`} className="brand">
          {store ? (
            <>
              {store.logoUrl && <span className="logo"><Image src={store.logoUrl} alt="" fill className="object-cover" sizes="36px" /></span>}
              <span className="name">{store.name}</span>
            </>
          ) : <span className="h-4 w-24 rounded-full bg-[#F0F0F0] animate-pulse" />}
        </Link>
        {searchable && template === 'market' && (
          <form role="search" onSubmit={search}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.6-4.6" /></svg>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products" />
          </form>
        )}
        <div className="acts">
          {page && <Link href={`/${slug}${page[0]}`} className="page">{page[1]}</Link>}
          {searchable && template !== 'market' && (
            <Link href={`/${slug}/shop?find=1`} className="find" aria-label="Search products">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.6-4.6" /></svg>
            </Link>
          )}
          <Link href={signedIn ? `/${slug}/account?tab=orders` : `/${slug}/auth`} aria-label={signedIn ? mine : 'Sign in'}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
            <span className="txt">{signedIn ? mine : 'Sign in'}</span>
          </Link>
          {signedIn && (
            <Link href={`/${slug}/account?tab=wishlist`} aria-label="Wishlist">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" /></svg>
              <Count n={saved} />
            </Link>
          )}
          {cart && <button type="button" onClick={onCart} aria-label={`Cart, ${count} item${count === 1 ? '' : 's'}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0" /></svg>
            <Count n={count} />
          </button>}
        </div>
      </div>
    </header>
  );
}
