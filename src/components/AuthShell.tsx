import { ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import HeroScene from './HeroScene';

interface AuthShellProps {
  /** The form. */
  children: ReactNode;
  /** Large headline over the scene (md and up). */
  headline: string;
  /** One supporting sentence under the headline (md and up). */
  sub?: string;
  /** Short trust line at the bottom left (md and up), e.g. "No commission. Cancel any time." */
  trust?: string;
  /** One-line headline shown in the phone banner. Defaults to the main headline. */
  bannerHeadline?: string;
  /** Optional real video to replace the drawn scene. */
  videoSrc?: string;
}

/**
 * Shared frame for every auth page.
 * md and up: two columns, the scene as the left background, the form on the right.
 * Below 768px: a 320px banner, with the form sliding up over it as a rounded sheet (24px overlap, 16px top corners).
 */
export default function AuthShell({ children, headline, sub, trust, bannerHeadline, videoSrc }: AuthShellProps) {
  return (
    <div className="min-h-dvh bg-deep md:grid md:grid-cols-2 md:bg-page">
      {/* Scene panel (tablet and up) */}
      <aside className="relative hidden md:block">
        <div className="sticky top-0 h-dvh overflow-hidden">
          <HeroScene fit="panel" videoSrc={videoSrc} className="absolute inset-0" />
          <div className="relative z-10 flex h-full flex-col justify-between p-10 lg:p-14">
            <Link href="/" aria-label="Kuxtoma home" className="inline-flex w-fit">
              <Image src="/logo-white.png" alt="Kuxtoma" width={110} height={30} className="h-7 w-auto object-contain" priority />
            </Link>
            <div className="max-w-md">
              <h1 className="text-[clamp(2rem,3.4vw,3rem)] font-medium leading-[1.05] tracking-[-0.03em] text-[#F3F3EF]">{headline}</h1>
              {sub && <p className="mt-4 text-[1.0625rem] leading-relaxed text-[#A0A0A8]">{sub}</p>}
              {trust && <p className="mt-8 border-t border-[#25272C] pt-5 text-sm text-[#A0A0A8]">{trust}</p>}
            </div>
          </div>
        </div>
      </aside>

      {/* Phone banner */}
      <div className="relative h-80 overflow-hidden md:hidden">
        <HeroScene fit="panel" videoSrc={videoSrc} className="absolute inset-0" />
        <div className="relative z-10 flex h-full flex-col justify-between px-5 pb-11 pt-5">
          <Link href="/" aria-label="Kuxtoma home" className="inline-flex w-fit">
            <Image src="/logo-white.png" alt="Kuxtoma" width={100} height={28} className="h-6 w-auto object-contain" priority />
          </Link>
          <h1 className="text-xl font-medium leading-tight tracking-[-0.02em] text-[#F3F3EF]">{bannerHeadline ?? headline}</h1>
        </div>
      </div>

      {/* Form: a sheet over the banner on phones, a plain column beside the scene on tablets and up */}
      <main className="modal-panel relative -mt-6 min-h-[calc(100dvh-18.5rem)] rounded-t-[16px] bg-page px-5 pb-12 pt-8 md:mt-0 md:flex md:min-h-dvh md:items-center md:justify-center md:rounded-none md:px-10 md:py-14 md:shadow-none">
        <div className="mx-auto w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
