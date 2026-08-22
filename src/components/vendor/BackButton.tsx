'use client';

import Link from 'next/link';
import { IconArrowLeft } from './icons';

type BackButtonProps = {
  /** Desktop text, e.g. "Back to Customers". Desktop keeps the original text-link look. */
  label: string;
  onClick?: () => void;
  href?: string;
};

export default function BackButton({ label, onClick, href }: BackButtonProps) {
  const mobile = href ? (
    <Link href={href} aria-label="Back" className="lg:hidden w-9 h-9 rounded-full bg-ink flex items-center justify-center text-white flex-shrink-0">
      <IconArrowLeft size={18} />
    </Link>
  ) : (
    <button onClick={onClick} aria-label="Back" className="lg:hidden w-9 h-9 rounded-full bg-ink flex items-center justify-center text-white flex-shrink-0">
      <IconArrowLeft size={18} />
    </button>
  );

  const desktopClass = 'hidden lg:inline-flex text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors';
  const desktop = href ? (
    <Link href={href} className={desktopClass}>← {label}</Link>
  ) : (
    <button onClick={onClick} className={desktopClass}>← {label}</button>
  );

  return (
    <>
      {mobile}
      {desktop}
    </>
  );
}
