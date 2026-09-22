export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../context/AuthContext';
import ConfirmProvider from '../components/ConfirmProvider';
import { ThemeSync } from '../components/ThemeToggle';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL('https://kuxtoma.com'),
  title: 'Free Online Store for Nigerian Vendors | Sell Anything Online | Kuxtoma',
  description: 'Create a free online store in Nigeria in 2 minutes. Accept payments, manage orders, and grow your business with Kuxtoma, the multi-vendor commerce platform built for Nigerian sellers.',
  keywords: [
    'online store Nigeria', 'sell online Nigeria', 'free online store Nigeria',
    'e-commerce platform Nigeria', 'multi-vendor platform Nigeria',
    'open online store free', 'Nigerian vendors', 'Paystack store',
    'accept bank transfer online', 'kuxtoma',
  ],
  openGraph: {
    type: 'website',
    siteName: 'Kuxtoma',
    title: 'Free Online Store for Nigerian Vendors | Kuxtoma',
    description: 'Create a free online store in Nigeria in 2 minutes. Accept payments, manage orders, and grow your business. All in one place.',
    url: 'https://kuxtoma.com',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kuxtoma: Free Online Store for Nigerian Vendors' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free Online Store for Nigerian Vendors | Kuxtoma',
    description: 'Create a free online store in Nigeria in 2 minutes. Accept payments, manage orders, and grow your business. All in one place.',
    images: ['/og-image.png'],
  },
  icons: {
    icon: '/icon.png',
    apple: '/icon.png',
  },
};

// Runs before first paint: apply the saved theme, or the system setting, so there is no flash.
const themeScript = `(function(){try{var t=localStorage.getItem('kuxtoma-theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}if(!/^\\/($|(vendor|admin|influencer|partners|contact|legal)(\\/|$))/.test(location.pathname)){t='light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={inter.className}>
        <AuthProvider>
          <ConfirmProvider>
            <ThemeSync />
            {children}
            <Toaster
              position="top-center"
              toastOptions={{
                // Flat soft tint over the page colour, hairline border, no shadow.
                style: {
                  background: 'linear-gradient(rgb(var(--soft)), rgb(var(--soft))) , rgb(var(--page))',
                  color: 'rgb(var(--ink))',
                  border: '1px solid rgb(var(--hairline))',
                  fontSize: '14px',
                  fontFamily: 'inherit',
                  borderRadius: '8px',
                  padding: '12px 16px',
                  boxShadow: 'none',
                  maxWidth: '28rem',
                },
                success: {
                  iconTheme: { primary: 'rgb(var(--success-strong))', secondary: 'rgb(var(--page))' },
                  style: {
                    background: 'linear-gradient(rgb(var(--success) / 0.12), rgb(var(--success) / 0.12)), rgb(var(--page))',
                    border: '1px solid rgb(var(--success) / 0.4)',
                  },
                },
                error: {
                  iconTheme: { primary: 'rgb(var(--danger-strong))', secondary: 'rgb(var(--page))' },
                  style: {
                    background: 'linear-gradient(rgb(var(--danger) / 0.10), rgb(var(--danger) / 0.10)), rgb(var(--page))',
                    border: '1px solid rgb(var(--danger) / 0.45)',
                  },
                },
              }}
            />
          </ConfirmProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
