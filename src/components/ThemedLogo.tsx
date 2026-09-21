import Image from 'next/image';

const SOURCES = {
  logo: { light: '/logo.png', dark: '/logo-white.png', width: 100, height: 28 },
  icon: { light: '/icon.png', dark: '/icon-white.png', width: 28, height: 28 },
} as const;

/** Brand mark that swaps to the white asset in dark mode (pure CSS, so there is no flash). */
export default function ThemedLogo({ kind = 'logo', className = '' }: { kind?: 'logo' | 'icon'; className?: string }) {
  const s = SOURCES[kind];
  return (
    <>
      <Image src={s.light} alt="Kuxtoma" width={s.width} height={s.height} className={`dark:hidden ${className}`} />
      <Image src={s.dark} alt="" aria-hidden="true" width={s.width} height={s.height} className={`hidden dark:block ${className}`} />
    </>
  );
}
