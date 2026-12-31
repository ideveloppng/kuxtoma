'use client';

import Link from 'next/link';
import { IconArrowLeft } from './icons';

type BackButtonProps = {
  /** e.g. "Back to Customers" */
  label: string;
  onClick?: () => void;
  href?: string;
};

export default function BackButton({ label, onClick, href }: BackButtonProps) {
  const className = 'inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-ink';
  const content = <><IconArrowLeft size={18} /> {label}</>;
  return href
    ? <Link href={href} className={className}>{content}</Link>
    : <button type="button" onClick={onClick} className={className}>{content}</button>;
}
