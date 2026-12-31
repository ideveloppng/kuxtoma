import localFont from 'next/font/local';

/** Headline font for the public pages. It has no naira sign, so amounts use Inter. */
export const display = localFont({
  src: [
    { path: '../../fonts/host-grotesk-500.woff2', weight: '500' },
    { path: '../../fonts/host-grotesk-600.woff2', weight: '600' },
  ],
  variable: '--font-display',
  display: 'swap',
});
