'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

type Theme = 'light' | 'dark';
const STORAGE_KEY = 'kuxtoma-theme';

/** Areas already redesigned for dark mode. Everything else stays light until its step lands. Keep in sync with the script in app/layout.tsx. */
export const DARK_READY = /^\/($|(vendor|admin|influencer|partners|contact|legal)(\/|$))/;

function savedOrSystem(): Theme {
  let stored: string | null = null;
  try { stored = localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Applies the right theme for the current route on client-side navigation. Renders nothing. */
export function ThemeSync() {
  const pathname = usePathname();
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', DARK_READY.test(pathname) ? savedOrSystem() : 'light');
  }, [pathname]);
  return null;
}

function currentTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

/** Sun / moon switch. The initial theme is set by the inline script in the document head, so there is no flash. */
export default function ThemeToggle({ className = '', tone = 'auto' }: { className?: string; tone?: 'auto' | 'light' }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(currentTheme());
    // Follow the system setting until the visitor makes a choice.
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      let stored: string | null = null;
      try { stored = localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
      if (stored === 'light' || stored === 'dark') return;
      if (!DARK_READY.test(window.location.pathname)) return;
      const next: Theme = mq.matches ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      setTheme(next);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  function toggle() {
    const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* storage blocked */ }
    setTheme(next);
  }

  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      // Render an inert placeholder until mounted so server and client markup match.
      disabled={theme === null}
      className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-200 active:scale-95 ${
        tone === 'light' ? 'text-[#F3F3EF] hover:bg-white/10' : 'text-ink hover:bg-soft'
      } ${className}`}
    >
      <svg
        aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
        className="absolute transition-all duration-300 ease-[cubic-bezier(.2,.7,.2,1)]"
        style={{ opacity: isDark ? 0 : 1, transform: isDark ? 'rotate(-90deg) scale(.6)' : 'rotate(0) scale(1)' }}
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
      <svg
        aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
        className="absolute transition-all duration-300 ease-[cubic-bezier(.2,.7,.2,1)]"
        style={{ opacity: isDark ? 1 : 0, transform: isDark ? 'rotate(0) scale(1)' : 'rotate(90deg) scale(.6)' }}
      >
        <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
      </svg>
    </button>
  );
}
