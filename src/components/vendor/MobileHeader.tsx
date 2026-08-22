'use client';

import Link from 'next/link';
import { IconArrowLeft } from './icons';

export default function MobileHeader({ title, backHref }: { title: string; backHref: string }) {
  return (
    <header className="lg:hidden sticky top-0 z-30 flex items-center gap-3 bg-white border-b border-hairline px-4 h-14">
      <Link href={backHref} aria-label="Back" className="w-9 h-9 flex-shrink-0 rounded-full bg-ink flex items-center justify-center text-white">
        <IconArrowLeft size={18} />
      </Link>
      <h1 className="text-[15px] font-bold text-ink truncate">{title}</h1>
    </header>
  );
}
