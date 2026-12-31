'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getPlatformPaymentConfig } from '../../lib/firestore';
import type { PlatformPaymentConfig } from '../../lib/types';
import ScrollToTop from '../ScrollToTop';
import WhatsAppWidget from '../WhatsAppWidget';
import HomeHeader from './HomeHeader';
import { display } from './font';
import { useHomeMotion } from './motion';
import './home.css';

const FOOTER: [string, [string, string][]][] = [
  ['Platform', [['Open a store', '/vendor/register'], ['Vendor login', '/vendor'], ['Partner programme', '/partners'], ['Become a partner', '/influencer/register'], ['Partner login', '/influencer']]],
  ['Product', [['Features', '/#features'], ['How it works', '/#how-it-works'], ['Pricing', '/#pricing'], ['Questions', '/#faq'], ['Contact', '/contact']]],
  ['Legal', [['Privacy policy', '/legal/privacy'], ['Terms of service', '/legal/terms'], ['Cookie policy', '/legal/cookies']]],
];

const SOCIALS: [keyof PlatformPaymentConfig, string][] = [
  ['socialInstagram', 'Instagram'], ['socialTiktok', 'TikTok'], ['socialTwitter', 'X'], ['socialFacebook', 'Facebook'], ['socialYoutube', 'YouTube'], ['socialLinkedin', 'LinkedIn'],
];

/** Header, footer, font and movement shared by every public page. */
export default function SiteFrame({ here, partner, children }: { here: string; partner?: boolean; children: React.ReactNode }) {
  const root = useHomeMotion();
  const [config, setConfig] = useState<PlatformPaymentConfig | null>(null);

  useEffect(() => { getPlatformPaymentConfig().then(setConfig).catch(() => {}); }, []);

  const socials = SOCIALS.filter(([key]) => config?.[key]);

  return (
    // `ui-round` keeps the rounded corners: globals.css squares off everything outside it.
    <div ref={root} className={`kx ui-round ${display.variable}`}>
      <HomeHeader here={here} partner={partner} />
      <main>{children}</main>

      <footer className="k-night k-foot">
        <div className="k-wrap">
          <div className="k-foot-grid">
            <p className="k-foot-say">The multi-vendor commerce platform built for modern African businesses.</p>
            {FOOTER.map(([title, links]) => (
              <nav key={title} aria-label={title}>
                <p>{title}</p>
                <ul>{links.map(([label, href]) => <li key={label}>{href.startsWith('/#') ? <a href={here === '/' ? href.slice(1) : href}>{label}</a> : <Link href={href}>{label}</Link>}</li>)}</ul>
              </nav>
            ))}
          </div>
          <Image src="/logo-white.png" alt="" width={1280} height={282} className="k-foot-mark" sizes="(min-width: 80rem) 1280px, 92vw" />
          <div className="k-foot-end">
            <p>© {new Date().getFullYear()} Kuxtoma. All rights reserved.</p>
            {socials.length > 0 && <p>{socials.map(([key, label]) => <a key={key} href={config?.[key] as string} target="_blank" rel="noopener noreferrer">{label}</a>)}</p>}
          </div>
        </div>
      </footer>

      <WhatsAppWidget />
      <ScrollToTop />
    </div>
  );
}
