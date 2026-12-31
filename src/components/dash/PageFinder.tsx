'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { IconSearch } from '../vendor/icons';

export interface FinderPage {
  href: string;
  label: string;
}

/** Type a few letters to jump to any page. Cmd or Ctrl + K opens it. */
export default function PageFinder({ pages }: { pages: FinderPage[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const wanted = query.trim().toLowerCase();
  const found = wanted ? pages.filter((p) => p.label.toLowerCase().includes(wanted)).slice(0, 7) : [];

  function close() {
    setQuery('');
    setOpen(false);
    input.current?.blur();
  }

  return (
    <form
      role="search"
      className="kd-find"
      onSubmit={(e) => { e.preventDefault(); if (found[0]) { router.push(found[0].href); close(); } }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}
    >
      <IconSearch size={18} />
      <input
        ref={input}
        type="search"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Escape') close(); }}
        placeholder="Find a page"
        aria-label="Find a page"
        autoComplete="off"
      />
      <kbd>⌘K</kbd>
      {open && wanted && (
        <div className="kd-found">
          {found.length === 0 && <p>No page with that name.</p>}
          {found.map((p) => <Link key={p.href} href={p.href} onClick={close}>{p.label}</Link>)}
        </div>
      )}
    </form>
  );
}
