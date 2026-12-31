'use client';

import Link from 'next/link';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { useCategories } from './layout';

export default function CategoryNav() {
  const params      = useParams();
  const slug        = params.slug as string;
  const pathname    = usePathname();
  const searchParams = useSearchParams();
  const { categories } = useCategories();

  if (!categories.length) return null;

  const currentCategory = searchParams.get('category') ?? '';
  const isShop = pathname.includes('/shop');
  const isHome = pathname.replace(/\/$/, '').endsWith(slug) || pathname === '/';

  const tab = (href: string, label: string, on: boolean) => (
    <Link key={label} href={href} aria-current={on ? 'page' : undefined}>{label}</Link>
  );

  return (
    <nav className="kt-tabs" aria-label="Shop categories" data-home={isHome ? '' : undefined}>
      <div className="kt-wrap scrollbar-hide">
        {tab(`/${slug}`, 'Home', isHome)}
        {tab(`/${slug}/shop`, 'Shop all', isShop && !currentCategory)}
        {categories.map((cat) => tab(`/${slug}/shop?category=${encodeURIComponent(cat)}`, cat, isShop && currentCategory === cat))}
      </div>
    </nav>
  );
}
