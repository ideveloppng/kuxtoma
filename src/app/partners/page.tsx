import type { Metadata } from 'next';
import PartnersClient from './PartnersClient';

export const metadata: Metadata = {
  title: 'Partner Programme — Earn 30% Commission | Kuxtoma',
  description: 'Join the Kuxtoma Partner Programme and earn 30% commission for every vendor you refer. Free to join, no earnings cap, paid directly to your Nigerian bank account.',
  openGraph: {
    title: 'Kuxtoma Partner Programme — Earn 30% Commission',
    description: 'Earn 30% commission for every vendor you refer to Kuxtoma. Free to join, no earnings cap, paid to your Nigerian bank account.',
    url: 'https://kuxtoma.com/partners',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Kuxtoma Partner Programme' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kuxtoma Partner Programme — Earn 30% Commission',
    description: 'Earn 30% commission for every vendor you refer to Kuxtoma. Free to join, no earnings cap.',
  },
};

export default function PartnersPage() {
  return <PartnersClient />;
}
