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
    <div className="px-3 py-2.5 bg-[#F9F9F9] space-y-2 border-t border-[#E5E5E5]">
      <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">Link when clicked (optional)</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Select product</label>
          <select
            value={productId}
            onChange={(e) => onProductChange(e.target.value)}
            className="border border-[#E5E5E5] px-2 py-2 text-[11px] bg-white focus:outline-none focus:border-black"
          >
            <option value="">— No product link —</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Or custom URL</label>
          <input
            type="url"
            placeholder="https://..."
            value={customUrl}
            onChange={(e) => onUrlChange(e.target.value)}
            className="border border-[#E5E5E5] px-2 py-2 text-[11px] bg-white focus:outline-none focus:border-black"
          />
        </div>
      </div>
      {(productId || customUrl) && (
        <p className="text-[10px] text-green-700 flex items-center gap-1">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          Linked — customers will be taken to this destination when they tap the banner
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

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Settings</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Promotions</h2>
      </div>
      <SettingsNav />

      <form onSubmit={savePromotions} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Promotions</p>
          <p className="text-[11px] text-[#737373] mt-1">
            Announcement bar and image banners shown on your storefront.
          </p>
        </div>
        <div className="px-6 py-5 space-y-6">

          {/* Announcement bar */}
          <div className="space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Announcement Bar</p>
            <input
              type="text"
              maxLength={120}
              placeholder='e.g. "Free delivery this week on all orders! 🎉"'
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black"
            />
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mr-1">Colour</p>
              {([
                { key: 'black', bg: 'bg-[#0A0A0A]', label: 'Black' },
                { key: 'red',   bg: 'bg-red-600',   label: 'Red' },
                { key: 'green', bg: 'bg-green-600',  label: 'Green' },
                { key: 'amber', bg: 'bg-amber-500',  label: 'Amber' },
                { key: 'blue',  bg: 'bg-blue-600',   label: 'Blue' },
              ] as { key: Store['announcementColor']; bg: string; label: string }[]).map(({ key, bg, label }) => (
                <button
                  key={key}
                  type="button"
                  title={label}
                  onClick={() => setAnnouncementColor(key)}
                  className={`w-7 h-7 ${bg} transition-all ${announcementColor === key ? 'ring-2 ring-offset-2 ring-black' : 'opacity-60 hover:opacity-100'}`}
                />
              ))}
            </div>
            {announcementText.trim() && (
              <div className={`px-4 py-2.5 text-center text-[12px] font-medium ${
                announcementColor === 'black' ? 'bg-[#0A0A0A] text-white' :
                announcementColor === 'red'   ? 'bg-red-600 text-white' :
                announcementColor === 'green' ? 'bg-green-600 text-white' :
                announcementColor === 'amber' ? 'bg-amber-500 text-black' :
                'bg-blue-600 text-white'
              }`}>
                {announcementText}
              </div>
            )}
          </div>

          {/* Promo banners */}
          <div className="space-y-3 border-t border-[#E5E5E5] pt-5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Image Banners</p>
            <p className="text-[11px] text-[#737373] leading-relaxed">
              Add promotional images to your storefront. Rectangular banners display full-width; square banners appear in a grid.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              {(['rectangular', 'square'] as const).map((shape) => (
                <label key={shape} className="flex-1 flex items-center justify-center gap-2 border border-dashed border-[#CCCCCC] hover:border-black bg-[#F9F9F9] hover:bg-white py-3 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-all cursor-pointer">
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
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
                  Staged — will upload on save
                </p>
                {newBannerFiles.map(({ preview, shape, productId, customUrl }, i) => (
                  <div key={i} className="border border-dashed border-[#AAAAAA]">
                    <div className={`relative overflow-hidden ${shape === 'square' ? 'aspect-square' : 'aspect-[4/1]'}`}>
                      <Image src={preview} alt="" fill className="object-cover opacity-80" />
                      <span className="absolute top-1 left-1 bg-black/60 text-white text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5">
                        {shape === 'square' ? '1:1' : 'Wide'} · New
                      </span>
                      <button type="button" onClick={() => removeNewBanner(i)}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/70 hover:bg-red-600 text-white flex items-center justify-center text-xs">×</button>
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
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Saved Banners</p>
                {promoBanners.map((b) => {
                  const edit = bannerLinks[b.id] ?? { productId: '', customUrl: '' };
                  return (
                    <div key={b.id} className="border border-[#E5E5E5]">
                      <div className={`relative overflow-hidden group ${b.shape === 'square' ? 'aspect-square' : 'aspect-[4/1]'}`}>
                        <Image src={b.url} alt="" fill className="object-cover" />
                        <span className="absolute top-1 left-1 bg-black/50 text-white text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5">
                          {b.shape === 'square' ? '1:1' : 'Wide'}
                        </span>
                        <button type="button" onClick={() => deleteBanner(b)} disabled={!!deletingBannerId}
                          className="absolute top-1 right-1 w-5 h-5 bg-black/70 hover:bg-red-600 text-white flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-40">{deletingBannerId === b.id ? '…' : '×'}</button>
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
        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={savingPromos}>Save Promotions</Button>
        </div>
      </form>
    </div>
  );
}
