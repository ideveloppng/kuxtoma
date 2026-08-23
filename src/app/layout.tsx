export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../context/AuthContext';
import ConfirmProvider from '../components/ConfirmProvider';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL('https://kuxtoma.com'),
  title: 'Free Online Store for Nigerian Vendors | Sell Anything Online | Kuxtoma',
  description: 'Create a free online store in Nigeria in 2 minutes. Accept payments, manage orders, and grow your business with Kuxtoma — the multi-vendor commerce platform built for Nigerian sellers.',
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
    description: 'Create a free online store in Nigeria in 2 minutes. Accept payments, manage orders, and grow your business — all in one place.',
    url: 'https://kuxtoma.com',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kuxtoma — Free Online Store for Nigerian Vendors' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free Online Store for Nigerian Vendors | Kuxtoma',
    description: 'Create a free online store in Nigeria in 2 minutes. Accept payments, manage orders, and grow your business — all in one place.',
    images: ['/og-image.png'],
  },
  icons: {
    icon: '/icon.png',
    apple: '/icon.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          <ConfirmProvider>
            {children}
            <Toaster
              position="top-right"
              toastOptions={{
                style: {
                  background: '#0A0A0A',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontFamily: 'inherit',
                  borderRadius: '0',
                  padding: '12px 16px',
                },
                error: {
                  style: {
                    background: '#FFFFFF',
                    color: '#dc2626',
                    border: '1px solid #fca5a5',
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
