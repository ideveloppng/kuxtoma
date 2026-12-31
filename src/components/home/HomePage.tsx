'use client';

import localFont from 'next/font/local';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getPlatformPaymentConfig } from '../../lib/firestore';
import type { HomeStores } from '../../lib/homeStoresPick';
import type { PlatformPaymentConfig } from '../../lib/types';
import ScrollToTop from '../ScrollToTop';
import WhatsAppWidget from '../WhatsAppWidget';
import Fan from './Fan';
import Faq from './Faq';
import HomeHeader from './HomeHeader';
import Icon from './Icon';
import NameShop from './NameShop';
import Partners from './Partners';
import Pricing from './Pricing';
import Slider from './Slider';
import Story from './Story';
import Tour from './Tour';
import { useHomeMotion } from './motion';
import './home.css';

const display = localFont({
  src: [
    { path: '../../fonts/host-grotesk-500.woff2', weight: '500' },
    { path: '../../fonts/host-grotesk-600.woff2', weight: '600' },
  ],
  variable: '--font-display',
  display: 'swap',
});

const KINDS: { title: string; text: string; photo: string; at: string }[] = [
  { title: 'Online stores', text: 'Sell products, count stock and send orders out for delivery.', photo: '/hero-background2.jpg', at: '72% 30%' },
  { title: 'Restaurants', text: 'A menu with add-ons, opening hours, pickup or delivery, and orders for later.', photo: '/hero-background3.jpg', at: '44% 30%' },
  { title: 'Fashion designers', text: 'Styles, fabrics, measurements and made-to-order pieces.', photo: 'https://images.unsplash.com/photo-1793172467302-bbe08880b883?auto=format&fit=crop&w=1600&q=80', at: '50% 50%' },
  { title: 'Salons and spas', text: 'Working hours, time slots and bookings.', photo: 'https://images.unsplash.com/photo-1706629503650-cade709d15e3?auto=format&fit=crop&w=1600&q=80', at: '50% 50%' },
];

const STEPS: [string, string][] = [
  ['Apply', 'Fill in your business name and category. It takes about two minutes.'],
  ['Get approved', 'We review your application, usually within 24 hours. Then your store goes live.'],
  ['Add products', 'Upload pictures, set prices and add your stock.'],
  ['Start selling', 'Share your link. Customers browse, order and pay.'],
];

const QUOTES: [string, string, string, string][] = [
  ['I went from zero to accepting orders in the same afternoon I registered. The bank transfer flow is exactly what my customers needed.', 'Adaeze O.', 'Fashion Retailer, Lagos', 'white'],
  ['Running three separate stores under one admin account is a game-changer. I finally have visibility across all my product lines.', 'Emeka T.', 'Electronics Distributor, Abuja', 'purple'],
  ['My customers trust the receipts upload flow. No more chasing payments on WhatsApp. It is all in the dashboard now.', 'Fatima M.', 'Home Goods Vendor, Kano', 'lilac'],
];

const FOOTER: [string, [string, string][]][] = [
  ['Platform', [['Open a store', '/vendor/register'], ['Vendor login', '/vendor'], ['Partner programme', '/partners'], ['Become a partner', '/influencer/register'], ['Partner login', '/influencer']]],
  ['Product', [['Features', '#features'], ['How it works', '#how-it-works'], ['Pricing', '#pricing'], ['Questions', '#faq'], ['Contact', '/contact']]],
  ['Legal', [['Privacy policy', '/legal/privacy'], ['Terms of service', '/legal/terms'], ['Cookie policy', '/legal/cookies']]],
];

const SOCIALS: [keyof PlatformPaymentConfig, string][] = [
  ['socialInstagram', 'Instagram'], ['socialTiktok', 'TikTok'], ['socialTwitter', 'X'], ['socialFacebook', 'Facebook'], ['socialYoutube', 'YouTube'], ['socialLinkedin', 'LinkedIn'],
];

export default function HomePage({ stores, start }: { stores: HomeStores; start: number }) {
  const root = useHomeMotion();
  const [config, setConfig] = useState<PlatformPaymentConfig | null>(null);

  useEffect(() => { getPlatformPaymentConfig().then(setConfig).catch(() => {}); }, []);

  const socials = SOCIALS.filter(([key]) => config?.[key]);

  return (
    // `ui-round` keeps the rounded corners: globals.css squares off everything outside it.
    <div ref={root} className={`kx ui-round ${display.variable}`}>
      <HomeHeader />
      <main>
        <section className="k-night k-hero">
          <div className="k-wrap k-hero-text">
            <h1 className="k-h1"><span>Your business is bigger</span> <span>than your DMs.</span></h1>
            <p className="k-lede">Open a free online store in 2 minutes. Products, payments and orders, all in one place. No developer. No wahala.</p>
            <div className="k-actions">
              <Link href="/vendor/register" className="k-btn k-btn-purple">Open a store for free <Icon name="arrow" size={18} /></Link>
              <a href="#how-it-works" className="k-btn k-btn-line">See how it works</a>
            </div>
          </div>
          <Fan stores={stores.cards} start={start} />
          {stores.names.length > 0 && (
            <div className="k-sellers">
              <p>Selling on Kuxtoma</p>
              <div>
                {[false, true].map((copy) => (
                  <ul key={String(copy)} aria-hidden={copy}>
                    {stores.names.map((n) => <li key={n.slug}><Link href={`/${n.slug}`} tabIndex={copy ? -1 : 0}>{n.name}</Link></li>)}
                  </ul>
                ))}
              </div>
            </div>
          )}
        </section>

        <Story />
        <NameShop />
        <Tour />

        <section className="k-section">
          <div className="k-wrap">
            <h2 className="k-h2" data-reveal>Made for the way you sell.</h2>
            <Slider label="Kinds of business" className="k-made">
              {KINDS.map((k, i) => (
                <article key={k.title} data-reveal style={{ '--i': i } as React.CSSProperties}>
                  <Image src={k.photo} alt="" fill sizes="(min-width: 64rem) 640px, 92vw" style={{ objectPosition: k.at }} />
                  <div><h3 className="k-h3">{k.title}</h3><p>{k.text}</p></div>
                </article>
              ))}
            </Slider>
          </div>
        </section>

        <section id="how-it-works" className="k-night k-section">
          <div className="k-wrap">
            <h2 className="k-h2" data-reveal>Live in four steps.</h2>
            <Slider label="Four steps" className="k-steps" ordered>
              {STEPS.map(([title, text], i) => (
                <li key={title} data-reveal style={{ '--i': i } as React.CSSProperties}><b>{i + 1}</b><div><h3 className="k-h3">{title}</h3><p>{text}</p></div></li>
              ))}
            </Slider>
          </div>
        </section>

        <Pricing />

        <section className="k-section k-soft">
          <div className="k-wrap">
            <h2 className="k-h2" data-reveal>Vendors love it.</h2>
            <Slider label="What vendors say" className="k-quotes">
              {QUOTES.map(([quote, name, role, tone], i) => (
                <figure key={name} className={`is-${tone}`} data-reveal style={{ '--i': i } as React.CSSProperties}>
                  <blockquote>&ldquo;{quote}&rdquo;</blockquote>
                  <figcaption><b>{name}</b>{role}</figcaption>
                </figure>
              ))}
            </Slider>
          </div>
        </section>

        <Partners />
        <Faq />

        <section className="k-night k-last">
          <div className="k-wrap" data-reveal>
            <h2 className="k-h1">Your store is one click away.</h2>
            <p className="k-lede">Open it today, add your products and share the link.</p>
            <Link href="/vendor/register" className="k-btn k-btn-purple">Open a store for free <Icon name="arrow" size={18} /></Link>
          </div>
        </section>
      </main>

      <footer className="k-night k-foot">
        <div className="k-wrap">
          <div className="k-foot-grid">
            <p className="k-foot-say">The multi-vendor commerce platform built for modern African businesses.</p>
            {FOOTER.map(([title, links]) => (
              <nav key={title} aria-label={title}>
                <p>{title}</p>
                <ul>{links.map(([label, href]) => <li key={label}>{href.startsWith('#') ? <a href={href}>{label}</a> : <Link href={href}>{label}</Link>}</li>)}</ul>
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
