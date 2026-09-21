'use client';

import { useEffect, useState, useRef, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId,
  getProductsForStore,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
} from '../../../lib/firestore';
import type { Store, Product, Category, ProductVariantOption, ProductVariant, ModifierGroup, DietaryTag } from '../../../lib/types';
import { DIETARY_TAGS, normalizeModifierGroups } from '../../../lib/restaurant';
import ModifierGroupsEditor from '../../../components/vendor/ModifierGroupsEditor';
import Table from '../../../components/Table';
import Button from '../../../components/Button';
import BackButton from '../../../components/vendor/BackButton';
import { Input, Textarea } from '../../../components/Input';
import Badge from '../../../components/Badge';
import { formatCurrency, formatDate } from '../../../lib/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../config/firebase';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../components/ConfirmProvider';
import Image from 'next/image';

type Mode = 'list' | 'new' | 'edit';

const emptyForm = {
  name: '', description: '', price: '', salePrice: '', stock: '', category: '', sku: '', videoUrl: '', isFeatured: false,
  prepTime: '',
};

// Menu items don't track stock; a large placeholder keeps legacy screens that read `stock` from showing "out of stock".
const MENU_STOCK = 9999;

interface OptionDraft { name: string; values: string; }

function buildVariantOptions(drafts: OptionDraft[]): ProductVariantOption[] {
  return drafts
    .filter((d) => d.name.trim() && d.values.trim())
    .map((d) => ({
      name: d.name.trim(),
      values: d.values.split(',').map((v) => v.trim()).filter(Boolean),
    }))
    .filter((o) => o.values.length > 0);
}

function generateCombinations(options: ProductVariantOption[]): Record<string, string>[] {
  if (!options.length) return [];
  return options.reduce<Record<string, string>[]>((acc, opt) => {
    if (!acc.length) return opt.values.map((v) => ({ [opt.name]: v }));
    return acc.flatMap((combo) => opt.values.map((v) => ({ ...combo, [opt.name]: v })));
  }, []);
}

function VendorProductsPageContent() {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [store, setStore]       = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading]   = useState(true);
  const [mode, setMode] = useState<Mode>('list');
  const [editTarget, setEditTarget] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  // existing saved URLs (editable in both new and edit)
  const [existingUrls, setExistingUrls] = useState<string[]>([]);
  // new files staged for upload
  const [newFiles, setNewFiles] = useState<File[]>([]);
  // object-URL previews for newFiles (revoked on cleanup)
  const [previews, setPreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Variant state
  const [hasVariants, setHasVariants] = useState(false);
  const [optionDrafts, setOptionDrafts] = useState<OptionDraft[]>([{ name: '', values: '' }]);
  const [variantStock, setVariantStock] = useState<Record<string, number>>({});
  const [variantPrice, setVariantPrice] = useState<Record<string, string>>({});

  // Restaurant menu-item state
  const [modifierGroups, setModifierGroups] = useState<ModifierGroup[]>([]);
  const [dietaryTags, setDietaryTags] = useState<DietaryTag[]>([]);

  // Revoke object URLs on unmount / when previews change
  useEffect(() => {
    return () => { previews.forEach((u) => URL.revokeObjectURL(u)); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previews]);

  const addFiles = useCallback((files: File[]) => {
    setNewFiles((prev) => {
      const next = [...prev, ...files];
      setPreviews((old) => {
        old.forEach((u) => URL.revokeObjectURL(u));
        return next.map((f) => URL.createObjectURL(f));
      });
      return next;
    });
  }, []);

  function removeExisting(idx: number) {
    setExistingUrls((prev) => prev.filter((_, i) => i !== idx));
  }

  function removeNew(idx: number) {
    setNewFiles((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setPreviews((old) => {
        URL.revokeObjectURL(old[idx]);
        return old.filter((_, i) => i !== idx);
      });
      return next;
    });
  }

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      setStore(s);
      if (s) {
        const [prods, cats] = await Promise.all([
          getProductsForStore(s.id),
          getCategories(s.id),
        ]);
        setProducts(prods);
        setCategories(cats);
      }
      setLoading(false);
    });
  }, [user]);

  function set(field: string, value: string) {
    setForm((p) => ({ ...p, [field]: value }));
  }

  const STARTER_LIMIT = 20;
  const isStarter     = !store?.plan || store.plan === 'starter';
  const atLimit       = isStarter && products.length >= STARTER_LIMIT;
  const isRestaurant  = store?.storeType === 'restaurant';
  const noun          = isRestaurant ? 'Menu Item' : 'Product';

  function openNew() {
    if (atLimit) {
      toast.error(`Starter plan is limited to ${STARTER_LIMIT} ${isRestaurant ? 'menu items' : 'products'}. Upgrade to add more.`);
      return;
    }
    setForm(emptyForm);
    setExistingUrls([]);
    setNewFiles([]);
    setPreviews((old) => { old.forEach((u) => URL.revokeObjectURL(u)); return []; });
    setEditTarget(null);
    setHasVariants(false);
    setOptionDrafts([{ name: '', values: '' }]);
    setVariantStock({});
    setVariantPrice({});
    setModifierGroups([]);
    setDietaryTags([]);
    setMode('new');
  }

  // Deep link from the dashboard's "New Product" quick action (/vendor/products?new=1)
  useEffect(() => {
    if (!loading && searchParams.get('new') === '1') {
      openNew();
      router.replace('/vendor/products');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, searchParams]);

  function openEdit(product: Product) {
    setForm({
      name: product.name,
      description: product.description,
      price: String(product.price),
      salePrice: product.salePrice !== undefined ? String(product.salePrice) : '',
      stock: String(product.stock),
      category: product.category ?? '',
      sku: product.sku ?? '',
      videoUrl: product.videoUrl ?? '',
      isFeatured: product.isFeatured ?? false,
      prepTime: product.prepTimeMins !== undefined ? String(product.prepTimeMins) : '',
    });
    setModifierGroups(product.modifierGroups ?? []);
    setDietaryTags(product.dietaryTags ?? []);
    setExistingUrls(product.imageUrls);
    setNewFiles([]);
    setPreviews((old) => { old.forEach((u) => URL.revokeObjectURL(u)); return []; });
    setEditTarget(product);

    if ((product.variants?.length ?? 0) > 0) {
      setHasVariants(true);
      setOptionDrafts(
        product.variantOptions?.map((o) => ({ name: o.name, values: o.values.join(', ') })) ??
        [{ name: '', values: '' }]
      );
      const stockMap: Record<string, number> = {};
      const priceMap: Record<string, string> = {};
      product.variants!.forEach((v) => {
        stockMap[v.id] = v.stock;
        if (v.price !== undefined) priceMap[v.id] = String(v.price);
      });
      setVariantStock(stockMap);
      setVariantPrice(priceMap);
    } else {
      setHasVariants(false);
      setOptionDrafts([{ name: '', values: '' }]);
      setVariantStock({});
      setVariantPrice({});
    }

    setMode('edit');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSubmitting(true);

    try {
      // Upload any newly staged files then combine with kept existing URLs
      let uploadedUrls: string[] = [];
      if (newFiles.length > 0) {
        uploadedUrls = await Promise.all(
          newFiles.map(async (f) => {
            const r = ref(storage, `products/${store.id}/${Date.now()}-${f.name}`);
            await uploadBytes(r, f);
            return getDownloadURL(r);
          })
        );
      }
      const imageUrls = [...existingUrls, ...uploadedUrls];

      let variantOptionsSaved: ProductVariantOption[] | undefined;
      let variantsSaved: ProductVariant[] | undefined;
      let stockValue: number;

      if (hasVariants && !isRestaurant) {
        variantOptionsSaved = buildVariantOptions(optionDrafts);
        const combinations = generateCombinations(variantOptionsSaved);
        variantsSaved = combinations.map((combo) => {
          const id = Object.entries(combo).map(([k, v]) => `${k}:${v}`).join('|');
          const priceOverride = variantPrice[id];
          return {
            id,
            options: combo,
            stock: variantStock[id] ?? 0,
            ...(priceOverride ? { price: parseFloat(priceOverride) } : {}),
          };
        });
        stockValue = variantsSaved.reduce((s, v) => s + v.stock, 0);
      } else {
        stockValue = isRestaurant ? MENU_STOCK : form.stock.trim() ? parseInt(form.stock, 10) : 0;
      }

      const parsedSalePrice = form.salePrice.trim() ? parseFloat(form.salePrice) : undefined;
      const parsedPrice = parseFloat(form.price);

      const data = {
        storeId: store.id,
        name: form.name,
        description: form.description,
        price: parsedPrice,
        ...(parsedSalePrice !== undefined && parsedSalePrice < parsedPrice
          ? { salePrice: parsedSalePrice }
          : { salePrice: undefined }),
        stock: stockValue,
        imageUrls,
        category: form.category,
        sku: form.sku,
        videoUrl: form.videoUrl.trim() || undefined,
        isActive: editTarget?.isActive ?? true,
        isFeatured: form.isFeatured,
        variantOptions: variantOptionsSaved,
        variants: variantsSaved,
        ...(isRestaurant ? {
          trackStock: false,
          isSoldOut: editTarget?.isSoldOut ?? false,
          prepTimeMins: form.prepTime.trim() ? Math.max(0, parseInt(form.prepTime, 10) || 0) : undefined,
          dietaryTags,
          modifierGroups: normalizeModifierGroups(modifierGroups),
        } : {}),
      };

      if (mode === 'edit' && editTarget) {
        await updateProduct(store.id, editTarget.id, data);
        setProducts((prev) => prev.map((p) => p.id === editTarget.id ? { ...p, ...data } : p));
        toast.success(`${noun} updated`);
      } else {
        const id = await createProduct(data);
        setProducts((prev) => [{ id, ...data } as Product, ...prev]);
        toast.success(`${noun} created`);
      }
      setMode('list');
    } catch {
      toast.error(`Failed to save ${noun.toLowerCase()}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(product: Product) {
    const ok = await confirmDialog({ title: `Delete ${noun}`, message: `Delete "${product.name}"?`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeletingId(product.id);
    try {
      await deleteProduct(store!.id, product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      toast.success(`${noun} deleted`);
    } catch {
      toast.error(`Failed to delete ${noun.toLowerCase()}`);
    } finally {
      setDeletingId(null);
    }
  }

  async function toggleActive(product: Product) {
    if (togglingId) return;
    setTogglingId(product.id);
    try {
      await updateProduct(store!.id, product.id, { isActive: !product.isActive });
      setProducts((prev) => prev.map((p) => p.id === product.id ? { ...p, isActive: !p.isActive } : p));
    } finally {
      setTogglingId(null);
    }
  }

  async function toggleSoldOut(product: Product) {
    if (togglingId) return;
    setTogglingId(product.id);
    try {
      await updateProduct(store!.id, product.id, { isSoldOut: !product.isSoldOut });
      setProducts((prev) => prev.map((p) => p.id === product.id ? { ...p, isSoldOut: !p.isSoldOut } : p));
    } catch {
      toast.error('Could not update availability');
    } finally {
      setTogglingId(null);
    }
  }

  const columns = [
    {
      key: 'product',
      header: isRestaurant ? 'Item' : 'Product',
      render: (p: Product) => (
        <div className="flex items-center gap-2">
          {p.imageUrls[0] ? (
            <div className="w-6 h-6 sm:w-10 sm:h-10 border border-[#E5E5E5] overflow-hidden flex-shrink-0 relative">
              <Image src={p.imageUrls[0]} alt={p.name} fill className="object-cover" />
            </div>
          ) : (
            <div className="w-6 h-6 sm:w-10 sm:h-10 border border-[#E5E5E5] bg-[#F5F5F5] flex-shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-bold text-[#0A0A0A] text-xs sm:text-sm truncate max-w-[90px] sm:max-w-none">{p.name}</p>
            {isRestaurant && (p.modifierGroups?.length ?? 0) > 0 && (
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">
                {p.modifierGroups!.length} option group{p.modifierGroups!.length !== 1 ? 's' : ''}
              </p>
            )}
            {p.sku && <p className="hidden sm:block text-[11px] text-[#737373]">SKU: {p.sku}</p>}
            {(p.variants?.length ?? 0) > 0 && (
              <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">
                {p.variants!.length} variant{p.variants!.length !== 1 ? 's' : ''}
              </p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      render: (p: Product) => p.salePrice !== undefined ? (
        <span className="flex flex-col">
          <span className="font-bold text-red-600 whitespace-nowrap">{formatCurrency(p.salePrice)}</span>
          <span className="text-[11px] text-[#AAAAAA] line-through whitespace-nowrap">{formatCurrency(p.price)}</span>
        </span>
      ) : (
        <span className="font-bold whitespace-nowrap">{formatCurrency(p.price)}</span>
      ),
    },
    isRestaurant
      ? {
          key: 'available',
          header: 'Today',
          render: (p: Product) => (
            <button onClick={() => toggleSoldOut(p)} disabled={togglingId === p.id} className="disabled:opacity-40">
              <Badge variant={p.isSoldOut ? 'error' : 'active'}>{p.isSoldOut ? 'Sold out' : 'Available'}</Badge>
            </button>
          ),
        }
      : {
          key: 'stock',
          header: 'Stock',
          render: (p: Product) => (
            <Badge variant={p.stock === 0 ? 'error' : p.stock < 5 ? 'warning' : 'neutral'}>
              {p.stock} left
            </Badge>
          ),
        },
    {
      key: 'status',
      header: isRestaurant ? 'On menu' : 'Status',
      render: (p: Product) => (
        <button onClick={() => toggleActive(p)} disabled={togglingId === p.id} className="disabled:opacity-40">
          <Badge variant={p.isActive ? 'active' : 'neutral'}>{togglingId === p.id ? '…' : p.isActive ? 'Active' : 'Off'}</Badge>
        </button>
      ),
    },
    {
      key: 'created',
      header: 'Added',
      hideOnMobile: true,
      render: (p: Product) => <span className="text-[#737373]">{formatDate(p.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      render: (p: Product) => (
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Icon-only on mobile */}
          <button
            onClick={() => openEdit(p)}
            aria-label="Edit"
            className="sm:hidden w-7 h-7 flex items-center justify-center border border-[#E5E5E5] hover:border-black bg-white transition-colors"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button
            onClick={() => handleDelete(p)}
            aria-label="Delete"
            disabled={deletingId === p.id}
            className="sm:hidden w-7 h-7 flex items-center justify-center border border-red-200 hover:bg-red-50 bg-white text-red-500 transition-colors disabled:opacity-40"
          >
            {deletingId === p.id ? (
              <span className="w-2.5 h-2.5 border border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
                <path d="M10 11v6m4-6v6"/><path d="M9 6V4h6v2"/>
              </svg>
            )}
          </button>
          {/* Text buttons on sm+ */}
          <Button size="sm" variant="secondary" onClick={() => openEdit(p)} className="hidden sm:inline-flex">Edit</Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => handleDelete(p)}
            loading={deletingId === p.id}
            className="hidden sm:inline-flex"
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  if (mode !== 'list') {
    return (
      <div className="max-w-2xl space-y-6">
        <div className="flex items-center gap-4">
          <BackButton label="Back" onClick={() => setMode('list')} />
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
            {mode === 'edit' ? `Edit ${noun}` : `New ${noun}`}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-5 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">{noun} Details</p>
          </div>
          <div className="px-6 py-5 space-y-4">
            <Input label={isRestaurant ? 'Item Name' : 'Product Name'} required placeholder={isRestaurant ? 'e.g. Jollof Rice & Chicken' : 'e.g. Premium Cotton T-Shirt'} value={form.name} onChange={(e) => set('name', e.target.value)} />
            <Textarea label="Description" placeholder={isRestaurant ? 'Describe the dish: ingredients, portion size...' : 'Describe your product...'} value={form.description} onChange={(e) => set('description', e.target.value)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Price (₦)" type="number" min="0" step="0.01" required placeholder="0.00" value={form.price} onChange={(e) => set('price', e.target.value)} />
              {isRestaurant ? (
                <Input label="Prep Time (minutes) — optional" type="number" min="0" placeholder="e.g. 25" hint="Overrides your restaurant's default prep time for this item." value={form.prepTime} onChange={(e) => set('prepTime', e.target.value)} />
              ) : !hasVariants && (
                <Input label="Stock Quantity — optional" type="number" min="0" placeholder="0" value={form.stock} onChange={(e) => set('stock', e.target.value)} />
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Input
                label="Sale Price (₦) — optional"
                type="number" min="0" step="0.01"
                placeholder="Leave blank if not on sale"
                hint="Must be lower than the regular price. Customers will see the original price struck through."
                value={form.salePrice}
                onChange={(e) => set('salePrice', e.target.value)}
              />
              {form.salePrice && parseFloat(form.salePrice) >= parseFloat(form.price || '0') && (
                <p className="text-[11px] text-red-600">Sale price must be lower than the regular price</p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                  Category
                  <span className="text-[#737373] normal-case tracking-normal font-normal text-[11px] ml-1">(optional)</span>
                </label>
                {categories.length > 0 ? (
                  <select
                    value={form.category}
                    onChange={(e) => set('category', e.target.value)}
                    className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                  >
                    <option value="">No category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                ) : (
                  <div className="border border-[#E5E5E5] px-4 py-3 bg-[#F5F5F5] flex items-center justify-between">
                    <span className="text-sm text-[#AAAAAA]">No categories yet</span>
                    <a
                      href="/vendor/categories"
                      className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] hover:underline"
                    >
                      Create →
                    </a>
                  </div>
                )}
              </div>
              {!isRestaurant && <Input label="SKU (optional)" placeholder="e.g. TSH-001" value={form.sku} onChange={(e) => set('sku', e.target.value)} />}
            </div>
            <label className="flex items-center gap-3 cursor-pointer w-fit">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                className="w-4 h-4 accent-black"
              />
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                {isRestaurant ? 'Show in Popular Items on the storefront' : 'Feature this product on the storefront'}
              </span>
            </label>

            <Input
              label="Product Video (optional)"
              type="url"
              placeholder="https://www.tiktok.com/@user/video/... or YouTube, Instagram..."
              hint="Paste a TikTok, YouTube, Instagram or any video link. Customers will see a Watch Video button on the product page."
              value={form.videoUrl}
              onChange={(e) => set('videoUrl', e.target.value)}
            />

            {/* ── Restaurant: dietary tags + add-ons ─────────────────── */}
            {isRestaurant && (
              <>
                <div className="border-t border-[#F0F0F0] pt-5 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Dietary Tags</p>
                  <div className="flex flex-wrap gap-2">
                    {DIETARY_TAGS.map((t) => {
                      const on = dietaryTags.includes(t.value);
                      return (
                        <button
                          key={t.value}
                          type="button"
                          onClick={() => setDietaryTags((prev) => on ? prev.filter((x) => x !== t.value) : [...prev, t.value])}
                          className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest border transition-colors ${
                            on ? 'border-black bg-black text-white' : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#737373] hover:border-black'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-[#F0F0F0] pt-5 space-y-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Options &amp; Add-ons</p>
                    <p className="text-[11px] text-[#737373] mt-0.5">
                      Let customers customise this item, e.g. &quot;Choose a protein&quot; (pick one, required) or &quot;Extras&quot; (pick several, +₦500 each).
                    </p>
                  </div>
                  <ModifierGroupsEditor value={modifierGroups} onChange={setModifierGroups} />
                </div>
              </>
            )}

            {/* ── Variants ─────────────────────────────────────────────── */}
            {!isRestaurant && (
            <div className="border-t border-[#F0F0F0] pt-5">
              <label className="flex items-center gap-3 cursor-pointer w-fit">
                <input
                  type="checkbox"
                  checked={hasVariants}
                  onChange={(e) => {
                    setHasVariants(e.target.checked);
                    if (!e.target.checked) {
                      setOptionDrafts([{ name: '', values: '' }]);
                      setVariantStock({});
                      setVariantPrice({});
                    }
                  }}
                  className="w-4 h-4 accent-black"
                />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                  This product has variants (sizes, colors, etc.)
                </span>
              </label>

              {hasVariants && (
                <div className="mt-4 space-y-5">
                  {/* Option group builder */}
                  <div className="space-y-3">
                    {optionDrafts.map((draft, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <div className="flex-1 grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Option name (e.g. Size)"
                            value={draft.name}
                            onChange={(e) => setOptionDrafts((prev) => prev.map((d, i) => i === idx ? { ...d, name: e.target.value } : d))}
                            className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
                          />
                          <input
                            type="text"
                            placeholder="Values, comma-separated (e.g. S, M, L, XL)"
                            value={draft.values}
                            onChange={(e) => setOptionDrafts((prev) => prev.map((d, i) => i === idx ? { ...d, values: e.target.value } : d))}
                            className="border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
                          />
                        </div>
                        {optionDrafts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setOptionDrafts((prev) => prev.filter((_, i) => i !== idx))}
                            className="mt-0.5 w-9 h-9 flex items-center justify-center border border-red-200 text-red-400 hover:bg-red-50 flex-shrink-0"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                    {optionDrafts.length < 3 && (
                      <button
                        type="button"
                        onClick={() => setOptionDrafts((prev) => [...prev, { name: '', values: '' }])}
                        className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors flex items-center gap-1.5"
                      >
                        <span className="text-base leading-none">+</span> Add another option
                      </button>
                    )}
                  </div>

                  {/* Variant stock grid */}
                  {(() => {
                    const opts = buildVariantOptions(optionDrafts);
                    const combos = generateCombinations(opts);
                    if (!combos.length) return null;
                    return (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-2">
                          Variant Stock &amp; Price
                        </p>
                        <div className="border border-[#E5E5E5] divide-y divide-[#E5E5E5]">
                          <div className="grid grid-cols-[1fr_80px_110px] px-4 py-2 bg-[#F5F5F5]">
                            <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Variant</p>
                            <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Stock</p>
                            <p className="text-[9px] font-bold uppercase tracking-widest text-[#AAAAAA]">Price (₦) override</p>
                          </div>
                          {combos.map((combo) => {
                            const id = Object.entries(combo).map(([k, v]) => `${k}:${v}`).join('|');
                            const label = Object.values(combo).join(' / ');
                            return (
                              <div key={id} className="grid grid-cols-[1fr_80px_110px] items-center px-4 py-2.5 gap-2">
                                <p className="text-sm text-[#0A0A0A]">{label}</p>
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="0"
                                  value={variantStock[id] ?? ''}
                                  onChange={(e) => setVariantStock((prev) => ({ ...prev, [id]: parseInt(e.target.value, 10) || 0 }))}
                                  className="border border-[#E5E5E5] px-2 py-1.5 text-sm bg-[#F9F9F9] focus:outline-none focus:border-black w-full"
                                />
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  placeholder={form.price || 'Base'}
                                  value={variantPrice[id] ?? ''}
                                  onChange={(e) => setVariantPrice((prev) => ({ ...prev, [id]: e.target.value }))}
                                  className="border border-[#E5E5E5] px-2 py-1.5 text-sm bg-[#F9F9F9] focus:outline-none focus:border-black w-full"
                                />
                              </div>
                            );
                          })}
                        </div>
                        <p className="text-[10px] text-[#AAAAAA] mt-1.5">
                          Leave price blank to use the base price above.
                        </p>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            )}

            {/* ── Image gallery manager ────────────────────────────────── */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                  Product Images
                </label>
                <span className="text-[10px] text-[#737373]">
                  {existingUrls.length + newFiles.length} image{existingUrls.length + newFiles.length !== 1 ? 's' : ''}
                </span>
              </div>

              {/* Thumbnail grid */}
              {(existingUrls.length > 0 || previews.length > 0) && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {/* Existing saved images */}
                  {existingUrls.map((url, i) => (
                    <div key={`existing-${i}`} className="relative group aspect-square border border-[#E5E5E5] bg-[#F5F5F5]">
                      <Image src={url} alt={`Image ${i + 1}`} fill className="object-cover" />
                      {i === 0 && existingUrls.length + newFiles.length > 0 && (
                        <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[7px] font-bold uppercase tracking-widest text-center py-0.5">
                          Cover
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeExisting(i)}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/70 hover:bg-red-600 text-white flex items-center justify-center text-xs leading-none transition-colors"
                        aria-label="Remove image"
                      >
                        ×
                      </button>
                    </div>
                  ))}

                  {/* New file previews */}
                  {previews.map((src, i) => (
                    <div key={`new-${i}`} className="relative group aspect-square border border-dashed border-[#AAAAAA] bg-[#F5F5F5]">
                      <Image src={src} alt={`New ${i + 1}`} fill className="object-cover opacity-80" />
                      <span className="absolute top-1 left-1 bg-black/50 text-white text-[7px] font-bold uppercase tracking-widest px-1 py-0.5">
                        New
                      </span>
                      <button
                        type="button"
                        onClick={() => removeNew(i)}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/70 hover:bg-red-600 text-white flex items-center justify-center text-xs leading-none transition-colors"
                        aria-label="Remove image"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Hidden file input */}
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length) addFiles(files);
                  // reset so same files can be re-selected
                  if (fileRef.current) fileRef.current.value = '';
                }}
              />

              {/* Add images button */}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center justify-center gap-2 border border-dashed border-[#CCCCCC] hover:border-black bg-[#F9F9F9] hover:bg-white py-4 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-all"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Add Images
              </button>

              <p className="text-[10px] text-[#AAAAAA]">
                First image is used as the cover. Click × to remove any image.
              </p>
            </div>
          </div>

          <div className="px-6 py-5 border-t border-[#E5E5E5] flex items-center gap-3">
            <Button type="submit" loading={submitting}>
              {mode === 'edit' ? 'Save Changes' : `Create ${noun}`}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setMode('list')}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">{isRestaurant ? 'Menu' : 'Products'}</h2>
        </div>
        <Button onClick={openNew} disabled={store?.status !== 'approved' || atLimit}>+ Add {noun}</Button>
      </div>

      {store?.status !== 'approved' && (
        <div className="border border-amber-400 bg-amber-50 px-5 py-3">
          <p className="text-sm text-amber-700">Your store must be approved before you can add {isRestaurant ? 'menu items' : 'products'}.</p>
        </div>
      )}

      {atLimit && (
        <div className="border border-amber-400 bg-amber-50 px-5 py-3 flex items-center justify-between gap-4 flex-wrap">
          <p className="text-sm text-amber-700">
            You&apos;ve reached the <strong>20-{isRestaurant ? 'item' : 'product'} limit</strong> on the Starter plan.
          </p>
          <a href="/vendor/plan" className="text-[10px] font-bold uppercase tracking-widest text-amber-700 hover:text-amber-900 whitespace-nowrap">
            Upgrade Plan →
          </a>
        </div>
      )}

      <Table columns={columns} data={products} loading={loading} emptyMessage={isRestaurant ? 'Your menu is empty. Add your first menu item.' : 'No products yet. Add your first product.'} size="relaxed" />
    </div>
  );
}

export default function VendorProductsPage() {
  return (
    <Suspense>
      <VendorProductsPageContent />
    </Suspense>
  );
}
