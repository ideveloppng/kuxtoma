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
  const isHome = !isShop;

  return (
    <nav className="bg-white border-b border-[#E5E5E5] sticky top-16 z-30 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        <div className="flex items-center overflow-x-auto scrollbar-hide -mb-px">
          {/* Home */}
          <Link
            href={`/${slug}`}
            className={`flex-none px-4 py-3.5 text-[0.6875rem] font-medium uppercase tracking-[0.14em] whitespace-nowrap border-b-2 transition-colors ${
              isHome
                ? 'border-[#0A0A0A] text-[#0A0A0A]'
                : 'border-transparent text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            Home
          </Link>

          {/* One tab per category */}
          {categories.map((cat) => {
            const active = isShop && currentCategory === cat;
            return (
              <Link
                key={cat}
                href={`/${slug}/shop?category=${encodeURIComponent(cat)}`}
                className={`flex-none px-4 py-3.5 text-[0.6875rem] font-medium uppercase tracking-[0.14em] whitespace-nowrap border-b-2 transition-colors ${
                  active
                    ? 'border-[#0A0A0A] text-[#0A0A0A]'
                    : 'border-transparent text-[#737373] hover:text-[#0A0A0A]'
                }`}
              >
                {cat}
              </Link>
            );
          })}

          {/* Shop All, always last */}
          <Link
            href={`/${slug}/shop`}
            className={`flex-none px-4 py-3.5 text-[0.6875rem] font-medium uppercase tracking-[0.14em] whitespace-nowrap border-b-2 transition-colors ${
              isShop && !currentCategory
                ? 'border-[#0A0A0A] text-[#0A0A0A]'
                : 'border-transparent text-[#737373] hover:text-[#0A0A0A]'
            }`}
          >
            Shop All
          </Link>
        </div>
      </div>
    </nav>
  );
}
