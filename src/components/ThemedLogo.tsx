import Image from 'next/image';

const SOURCES = {
  logo: { light: '/logo.png', dark: '/logo-white.png', width: 100, height: 28 },
  // '/icon.png' is not used here on purpose: src/app/icon.png makes Next.js auto-generate
  // a metadata route at that exact URL, which shadows the static file and 500s on request.
  icon: { light: '/icon-mark.png', dark: '/icon-white.png', width: 28, height: 28 },
} as const;

/**
 * Brand mark that swaps to the white asset in dark mode (pure CSS, so there is no flash).
 * `className` sizes the image; `wrapperClassName` controls where the mark shows (e.g. "hidden sm:inline-flex").
 * They are kept apart so a visibility class can never un-hide the wrong variant.
 */
export default function ThemedLogo({
  kind = 'logo',
  className = '',
  wrapperClassName = 'inline-flex',
  priority = false,
}: { kind?: 'logo' | 'icon'; className?: string; wrapperClassName?: string; priority?: boolean }) {
  const s = SOURCES[kind];
  return (
    <span className={wrapperClassName}>
      <Image src={s.light} alt="Kuxtoma" width={s.width} height={s.height} priority={priority} className={`dark:hidden ${className}`} />
      <Image src={s.dark} alt="" aria-hidden="true" width={s.width} height={s.height} priority={priority} className={`hidden dark:block ${className}`} />
    </span>
  );
}
