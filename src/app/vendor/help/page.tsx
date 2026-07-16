'use client';

import { useEffect, useState } from 'react';
import { getHelpArticles, getPlatformPaymentConfig } from '../../../lib/firestore';
import type { HelpArticle, PlatformPaymentConfig } from '../../../lib/types';

const SOCIAL_ITEMS: { key: keyof PlatformPaymentConfig; label: string; url: (v: string) => string }[] = [
  { key: 'socialInstagram', label: 'Instagram', url: (v) => `https://instagram.com/${v.replace(/^@/, '')}` },
  { key: 'socialTiktok',    label: 'TikTok',    url: (v) => `https://tiktok.com/@${v.replace(/^@/, '')}` },
  { key: 'socialFacebook',  label: 'Facebook',  url: (v) => v.startsWith('http') ? v : `https://facebook.com/${v}` },
  { key: 'socialTwitter',   label: 'X / Twitter', url: (v) => `https://twitter.com/${v.replace(/^@/, '')}` },
  { key: 'socialYoutube',   label: 'YouTube',   url: (v) => v.startsWith('http') ? v : `https://youtube.com/${v}` },
  { key: 'socialLinkedin',  label: 'LinkedIn',  url: (v) => v.startsWith('http') ? v : `https://linkedin.com/company/${v}` },
];

export default function VendorHelpPage() {
  const [articles, setArticles] = useState<HelpArticle[]>([]);
  const [config, setConfig]     = useState<PlatformPaymentConfig | null>(null);
  const [loading, setLoading]   = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getHelpArticles(true), getPlatformPaymentConfig()])
      .then(([arts, cfg]) => { setArticles(arts); setConfig(cfg); })
      .finally(() => setLoading(false));
  }, []);

  const categories    = Array.from(new Set(articles.map((a) => a.category))).filter(Boolean);
  const activeSocials = SOCIAL_ITEMS.filter((s) => config?.[s.key]);
  const whatsappHref  = config?.supportWhatsapp
    ? `https://wa.me/${config.supportWhatsapp.replace(/\D/g, '')}`
    : null;

  if (loading) return <p className="text-sm text-[#737373]">Loading…</p>;

  return (
    <div className="max-w-2xl space-y-8">

      <div>
        <h1 className="text-lg font-bold tracking-tight text-[#0A0A0A]">Help Center</h1>
        <p className="text-[12px] text-[#737373] mt-1">Answers to common questions about running your store.</p>
      </div>

      {/* ── WhatsApp CTA ── */}
      {whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-4 bg-[#25D366] px-5 py-4 rounded-none hover:bg-[#1ebe5c] transition-colors group"
        >
          <div className="w-9 h-9 bg-white/20 flex items-center justify-center flex-shrink-0">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="white">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
          </div>
          <div className="flex-1">
            <p className="text-white text-sm font-bold">Chat with Support on WhatsApp</p>
            <p className="text-white/75 text-[11px] mt-0.5">We typically reply within a few hours</p>
          </div>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" className="opacity-60 group-hover:translate-x-0.5 transition-transform">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </a>
      )}

      {/* ── Articles ── */}
      {articles.length === 0 ? (
        <div className="border border-[#E5E5E5] bg-white px-8 py-12 text-center">
          <p className="text-sm font-bold text-[#0A0A0A] mb-1">No articles yet</p>
          <p className="text-[12px] text-[#737373]">Help content is being prepared. Check back soon.</p>
        </div>
      ) : (
        categories.map((cat) => (
          <div key={cat}>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">{cat}</p>
            <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
              {articles
                .filter((a) => a.category === cat)
                .map((article) => (
                  <div key={article.id}>
                    <button
                      onClick={() => setExpanded((prev) => (prev === article.id ? null : article.id))}
                      className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-[#FAFAFA] transition-colors"
                    >
                      <span className="text-sm font-semibold text-[#0A0A0A]">{article.title}</span>
                      <span className="text-[#AAAAAA] ml-4 flex-shrink-0">
                        <svg
                          width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                          className={`transition-transform ${expanded === article.id ? 'rotate-180' : ''}`}
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </span>
                    </button>
                    {expanded === article.id && (
                      <div className="px-5 pb-5 bg-[#FAFAFA] border-t border-[#F0F0F0]">
                        <p className="text-sm text-[#737373] leading-relaxed whitespace-pre-line pt-3">{article.body}</p>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        ))
      )}

      {/* ── Contact info ── */}
      {(config?.contactEmail || config?.contactPhone || config?.contactAddress) && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Contact</p>
          <div className="border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5]">
            {config.contactEmail && (
              <div className="flex items-center gap-4 px-5 py-4">
                <div className="w-7 h-7 bg-[#F5F5F5] flex items-center justify-center flex-shrink-0">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0A0A0A" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Email</p>
                  <a href={`mailto:${config.contactEmail}`} className="text-sm font-semibold text-[#0A0A0A] hover:underline">
                    {config.contactEmail}
                  </a>
                </div>
              </div>
            )}
            {config.contactPhone && (
              <div className="flex items-center gap-4 px-5 py-4">
                <div className="w-7 h-7 bg-[#F5F5F5] flex items-center justify-center flex-shrink-0">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0A0A0A" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.8 19.79 19.79 0 0114 2.18 2 2 0 0116 4v3a2 2 0 01-1.44 1.93l-.17.06A16 16 0 0110 8c-.98 0-1.93.1-2.83.28L7 9a2 2 0 001.22 1.63l1.41.57A2 2 0 0111 13v1"/>
                  </svg>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Phone</p>
                  <a href={`tel:${config.contactPhone}`} className="text-sm font-semibold text-[#0A0A0A] hover:underline">
                    {config.contactPhone}
                  </a>
                </div>
              </div>
            )}
            {config.contactAddress && (
              <div className="flex items-center gap-4 px-5 py-4">
                <div className="w-7 h-7 bg-[#F5F5F5] flex items-center justify-center flex-shrink-0">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0A0A0A" strokeWidth="2">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                  </svg>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Address</p>
                  <p className="text-sm font-semibold text-[#0A0A0A]">{config.contactAddress}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Social links ── */}
      {activeSocials.length > 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-3">Follow Us</p>
          <div className="flex flex-wrap gap-2">
            {activeSocials.map((s) => {
              const value = config![s.key] as string;
              return (
                <a
                  key={s.key}
                  href={s.url(value)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border border-[#E5E5E5] bg-white px-4 py-2.5 text-[11px] font-bold tracking-widest text-[#0A0A0A] hover:bg-[#F5F5F5] transition-colors uppercase"
                >
                  {s.label}
                </a>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
}
