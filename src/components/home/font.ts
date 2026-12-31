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

/** Two more headline fonts for the shop templates (Table, Ritual and Atelier; Street). Loaded only where they are used. */
export const serif = localFont({ src: '../../fonts/instrument-serif-400.woff2', weight: '400', variable: '--font-serif', display: 'swap', preload: false });
export const poster = localFont({ src: '../../fonts/anton-400.woff2', weight: '400', variable: '--font-poster', display: 'swap', preload: false });
