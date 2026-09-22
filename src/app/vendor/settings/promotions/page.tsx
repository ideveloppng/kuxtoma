'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore, getProductsForStore } from '../../../../lib/firestore';
import type { Store, PromoBanner, Product } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../../../../../config/firebase';
import toast from 'react-hot-toast';
import Image from 'next/image';
import SettingsNav from '../_components/SettingsNav';

function BannerLinkEditor({ productId, customUrl, products, onProductChange, onUrlChange }: {
  productId: string;
  customUrl: string;
  products: Product[];
  onProductChange: (v: string) => void;
  onUrlChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2 border-t border-hairline bg-soft px-3 py-2.5">
      <p className="field-label">Link when clicked (optional)</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="field-label">Select product</label>
          <select
            value={productId}
            onChange={(e) => onProductChange(e.target.value)}
            className="rounded-ui border border-hairline bg-page px-2 py-2 text-[0.75rem] focus:border-ink focus:outline-none"
          >
            <option value="">No product link</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="field-label">Or custom URL</label>
          <input
            type="url"
            placeholder="https://..."
            value={customUrl}
            onChange={(e) => onUrlChange(e.target.value)}
            className="rounded-ui border border-hairline bg-page px-2 py-2 text-[0.75rem] focus:border-ink focus:outline-none"
          />
        </div>
      </div>
      {(productId || customUrl) && (
        <p className="flex items-center gap-1 text-[0.75rem] text-success-strong">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          Linked, customers will be taken to this destination when they tap the banner
        </p>
      )}
    </div>
  );
}

export default function SettingsPromotionsPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPromos, setSavingPromos] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementColor, setAnnouncementColor] = useState<Store['announcementColor']>('black');
  const [promoBanners, setPromoBanners] = useState<PromoBanner[]>([]);
  const [newBannerFiles, setNewBannerFiles] = useState<{ file: File; shape: 'rectangular' | 'square'; preview: string; productId: string; customUrl: string }[]>([]);
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [bannerLinks, setBannerLinks] = useState<Record<string, { productId: string; customUrl: string }>>({});
  const [deletingBannerId, setDeletingBannerId] = useState('');

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) {
        setAnnouncementText(s.announcementText ?? '');
        setAnnouncementColor(s.announcementColor ?? 'black');
        setPromoBanners(s.promoBanners ?? []);
        getProductsForStore(s.id).then((p) => setStoreProducts(p.filter((x) => x.isActive))).catch(() => {});
        const links: Record<string, { productId: string; customUrl: string }> = {};
        (s.promoBanners ?? []).forEach((b) => {
          if (b.link) {
            const productMatch = b.link.match(/\/product\/([^/?]+)/);
            if (productMatch) {
              links[b.id] = { productId: productMatch[1], customUrl: '' };
            } else {
              links[b.id] = { productId: '', customUrl: b.link };
            }
          } else {
            links[b.id] = { productId: '', customUrl: '' };
          }
        });
        setBannerLinks(links);
      }
      setLoading(false);
    });
  }, [user]);

  function computeLink(productId: string, customUrl: string): string | undefined {
    if (productId) return `/store/${store!.slug}/product/${productId}`;
    if (customUrl.trim()) return customUrl.trim();
    return undefined;
  }

  function addBannerFile(file: File, shape: 'rectangular' | 'square') {
    const preview = URL.createObjectURL(file);
    setNewBannerFiles((prev) => [...prev, { file, shape, preview, productId: '', customUrl: '' }]);
  }

  function removeNewBanner(index: number) {
    setNewBannerFiles((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function deleteBanner(banner: PromoBanner) {
    if (!store || deletingBannerId) return;
    setDeletingBannerId(banner.id);
    try {
      const updated = promoBanners.filter((b) => b.id !== banner.id);
      await updateStore(store.id, { promoBanners: updated });
      setPromoBanners(updated);
      deleteObject(ref(storage, banner.url)).catch(() => {});
      toast.success('Banner removed');
    } catch {
      toast.error('Failed to remove banner');
    } finally {
      setDeletingBannerId('');
    }
  }

  async function savePromotions(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSavingPromos(true);
    try {
      let uploaded: PromoBanner[] = promoBanners.map((b) => {
        const edit = bannerLinks[b.id];
        const link = edit ? computeLink(edit.productId, edit.customUrl) : b.link;
        return link ? { ...b, link } : { id: b.id, url: b.url, shape: b.shape };
      });
      for (const { file, shape, preview, productId, customUrl } of newBannerFiles) {
        const r = ref(storage, `stores/${store.id}/promo-banners/${Date.now()}-${file.name}`);
        await uploadBytes(r, file);
        const url = await getDownloadURL(r);
        const link = computeLink(productId, customUrl);
        uploaded = [...uploaded, { id: Date.now().toString() + Math.random(), url, shape, ...(link ? { link } : {}) }];
        URL.revokeObjectURL(preview);
      }
      await updateStore(store.id, {
        announcementText: announcementText.trim() || undefined,
        announcementColor,
        promoBanners: uploaded,
      });
      setPromoBanners(uploaded);
      setNewBannerFiles([]);
      setStore((prev) => prev ? { ...prev, announcementText: announcementText.trim() || undefined, announcementColor, promoBanners: uploaded } : null);
      toast.success('Promotions saved');
    } catch {
      toast.error('Failed to save promotions');
    } finally {
      setSavingPromos(false);
    }
  }

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-6 w-full">
      <div>
        <p className="field-label mb-1">Settings</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Promotions</h2>
      </div>
      <SettingsNav />

      <form onSubmit={savePromotions} className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-6 py-5">
          <p className="field-label text-ink">Promotions</p>
          <p className="mt-1 text-[0.8125rem] text-muted">
            Announcement bar and image banners shown on your storefront.
          </p>
        </div>
        <div className="px-6 py-5 space-y-6">

          {/* Announcement bar */}
          <div className="space-y-3">
            <p className="field-label">Announcement Bar</p>
            <input
              type="text"
              maxLength={120}
              placeholder='e.g. "Free delivery this week on all orders! 🎉"'
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              <p className="field-label mr-1">Colour</p>
              {/* Fixed literal colours, not design tokens: this previews the public storefront's
                  announcement bar, which is unaffected by the vendor's own dashboard theme. */}
              {([
                { key: 'black', hex: '#0B0C0E', text: '#FFFFFF', label: 'Black' },
                { key: 'red',   hex: '#DC2626', text: '#FFFFFF', label: 'Red' },
                { key: 'green', hex: '#16A34A', text: '#FFFFFF', label: 'Green' },
                { key: 'amber', hex: '#F59E0B', text: '#1A1200', label: 'Amber' },
                { key: 'blue',  hex: '#6B6CF4', text: '#FFFFFF', label: 'Blue' },
              ] as { key: Store['announcementColor']; hex: string; text: string; label: string }[]).map(({ key, hex, label }) => (
                <button
                  key={key}
                  type="button"
                  title={label}
                  onClick={() => setAnnouncementColor(key)}
                  style={{ backgroundColor: hex }}
                  className={`h-7 w-7 rounded-full transition-all ${announcementColor === key ? 'ring-2 ring-offset-2 ring-ink' : 'opacity-60 hover:opacity-100'}`}
                />
              ))}
            </div>
            {announcementText.trim() && (() => {
              const swatch = { black: '#0B0C0E', red: '#DC2626', green: '#16A34A', amber: '#F59E0B', blue: '#6B6CF4' } as const;
              const textColor = { black: '#FFFFFF', red: '#FFFFFF', green: '#FFFFFF', amber: '#1A1200', blue: '#FFFFFF' } as const;
              const c = (announcementColor ?? 'black') as keyof typeof swatch;
              return (
                <div
                  className="rounded-ui px-4 py-2.5 text-center text-[0.75rem] font-medium"
                  style={{ backgroundColor: swatch[c], color: textColor[c] }}
                >
                  {announcementText}
                </div>
              );
            })()}
          </div>

          {/* Promo banners */}
          <div className="space-y-3 border-t border-hairline pt-5">
            <p className="field-label">Image Banners</p>
            <p className="text-[0.8125rem] leading-relaxed text-muted">
              Add promotional images to your storefront. Rectangular banners display full-width; square banners appear in a grid.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              {(['rectangular', 'square'] as const).map((shape) => (
                <label key={shape} className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-ui border border-dashed border-field bg-soft py-3 text-[0.75rem] font-medium text-muted transition-all hover:border-ink hover:bg-page hover:text-ink">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                  {shape === 'rectangular' ? 'Add Rectangular' : 'Add Square'}
                  <input
                    type="file" accept="image/*" className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) addBannerFile(f, shape); e.target.value = ''; }}
                  />
                </label>
              ))}
            </div>

            {newBannerFiles.length > 0 && (
              <div className="space-y-3">
                <p className="field-label">
                  Staged, will upload on save
                </p>
                {newBannerFiles.map(({ preview, shape, productId, customUrl }, i) => (
                  <div key={i} className="overflow-hidden rounded-ui border border-dashed border-field">
                    <div className={`relative overflow-hidden ${shape === 'square' ? 'aspect-square' : 'aspect-[4/1]'}`}>
                      <Image src={preview} alt="" fill className="object-cover opacity-80" />
                      <span className="absolute left-1 top-1 rounded-full bg-deep/60 px-2 py-0.5 text-[0.6875rem] font-medium text-white">
                        {shape === 'square' ? '1:1' : 'Wide'} · New
                      </span>
                      <button type="button" onClick={() => removeNewBanner(i)}
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-deep/70 text-xs text-page hover:bg-danger-strong">×</button>
                    </div>
                    <BannerLinkEditor
                      productId={productId}
                      customUrl={customUrl}
                      products={storeProducts}
                      onProductChange={(v) => setNewBannerFiles((prev) => prev.map((f, j) => j === i ? { ...f, productId: v, customUrl: '' } : f))}
                      onUrlChange={(v) => setNewBannerFiles((prev) => prev.map((f, j) => j === i ? { ...f, customUrl: v, productId: '' } : f))}
                    />
                  </div>
                ))}
              </div>
            )}

            {promoBanners.length > 0 && (
              <div className="space-y-3">
                <p className="field-label">Saved Banners</p>
                {promoBanners.map((b) => {
                  const edit = bannerLinks[b.id] ?? { productId: '', customUrl: '' };
                  return (
                    <div key={b.id} className="overflow-hidden rounded-ui border border-hairline">
                      <div className={`group relative overflow-hidden ${b.shape === 'square' ? 'aspect-square' : 'aspect-[4/1]'}`}>
                        <Image src={b.url} alt="" fill className="object-cover" />
                        <span className="absolute left-1 top-1 rounded-full bg-deep/50 px-2 py-0.5 text-[0.6875rem] font-medium text-white">
                          {b.shape === 'square' ? '1:1' : 'Wide'}
                        </span>
                        <button type="button" onClick={() => deleteBanner(b)} disabled={!!deletingBannerId}
                          className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-deep/70 text-xs text-page opacity-0 transition-opacity hover:bg-danger-strong disabled:opacity-40 group-hover:opacity-100">{deletingBannerId === b.id ? '…' : '×'}</button>
                      </div>
                      <BannerLinkEditor
                        productId={edit.productId}
                        customUrl={edit.customUrl}
                        products={storeProducts}
                        onProductChange={(v) => setBannerLinks((prev) => ({ ...prev, [b.id]: { productId: v, customUrl: '' } }))}
                        onUrlChange={(v) => setBannerLinks((prev) => ({ ...prev, [b.id]: { productId: '', customUrl: v } }))}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <div className="border-t border-hairline px-6 py-5">
          <Button type="submit" loading={savingPromos}>Save Promotions</Button>
        </div>
      </form>
    </div>
  );
}
