export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../context/AuthContext';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Kuxtoma — Multi-Vendor Commerce',
  description: 'Launch your store. Sell anything.',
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
        </AuthProvider>
      </body>
    </html>
  );
}
