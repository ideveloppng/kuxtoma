'use client';

import { createContext, useContext, useState, useEffect, useRef, ReactNode, Suspense } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import CategoryNav from './CategoryNav';
import StoreHeader from './StoreHeader';
import Link from 'next/link';
import Image from 'next/image';
import { getStoreBySlug, getWishlist, addToWishlist, removeFromWishlist, trackEvent } from '../../../lib/firestore';
import type { Store, CartItem, StoreBranding } from '../../../lib/types';
import { useAuth } from '../../../context/AuthContext';
import { formatCurrency } from '../../../lib/firestore';
import WhatsAppWidget from '../../../components/WhatsAppWidget';
import toast from 'react-hot-toast';
import { brandFromParam, brandVars, cleanBranding } from '../../../lib/branding';
import { Announcement } from './_templates/parts';
import useSlidingRows from '../../../components/dash/useSlidingRows';
import { display, poster, serif } from '../../../components/home/font';
import { getStoreTemplates, resolveTemplate } from '../../../lib/storeTemplates';
import './store.css';
import './trades.css';

// ─── Cart Context ──────────────────────────────────────────────────────────────

interface CartContextValue {
  items: CartItem[];
  /** quiet: the page shows the order itself, so the cart panel stays shut. */
  addItem: (item: Omit<CartItem, 'quantity'> & { quantity?: number }, quiet?: boolean) => void;
  removeItem: (productId: string, variantId?: string, lineKey?: string) => void;
  updateQuantity: (productId: string, qty: number, variantId?: string, lineKey?: string) => void;
  clearCart: () => void;
  openCart: () => void;
  total: number;
  count: number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within StoreLayout');
  return ctx;
}

// ─── Wishlist Context ─────────────────────────────────────────────────────────

interface WishlistContextValue {
  wishlist: string[];
  toggle: (productId: string) => Promise<void>;
  isWishlisted: (productId: string) => boolean;
  isPending: (productId: string) => boolean;
}

const WishlistContext = createContext<WishlistContextValue>({
  wishlist: [],
  toggle: async () => {},
  isWishlisted: () => false,
  isPending: () => false,
});
export function useWishlist() { return useContext(WishlistContext); }

// ─── Store Context ─────────────────────────────────────────────────────────────

interface StoreContextValue {
  store: Store | null;
  loading: boolean;
  /** Id of the website design in use (see lib/storeTemplates.ts). */
  template: string;
  /** True while a design is only being looked at, from the vendor's template page. */
  preview: boolean;
}

const StoreContext = createContext<StoreContextValue>({ store: null, loading: true, template: 'classic', preview: false });
export function useStore() { return useContext(StoreContext); }

// ─── Categories Context (populated by child pages after loading products) ─────

interface CategoriesContextValue {
  categories: string[];
  setCategories: (cats: string[]) => void;
}

const CategoriesContext = createContext<CategoriesContextValue>({ categories: [], setCategories: () => {} });
export function useCategories() { return useContext(CategoriesContext); }

// ─── Layout ───────────────────────────────────────────────────────────────────

export default function StoreLayout({ children }: { children: ReactNode }) {
  const params = useParams();
  const pathname = usePathname() ?? '';
  const isCheckout = pathname.endsWith('/checkout') || pathname.includes('/product/');
  const slug = params.slug as string;
  const { user, profile, signOut } = useAuth();
  const router = useRouter();

  const [store, setStore] = useState<Store | null>(null);
  const [storeLoading, setStoreLoading] = useState(true);
  // Category tabs and product rows: swipe with a finger or drag with a mouse, in every template
  const shell = useRef<HTMLDivElement>(null);
  useSlidingRows(shell, `${pathname}${store ? '' : ' loading'}`);
  // ?template=studio shows that design without saving it. ?frame hides the note, for the small pictures on the vendor's page.
  const [previewing, setPreviewing] = useState<{ id: string | null; framed: boolean; brand: StoreBranding | null } | null>(null);
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [pendingWishlistIds, setPendingWishlistIds] = useState<Set<string>>(new Set());
  const [categories, setCategories] = useState<string[]>([]);

  // Load wishlist whenever auth state or store changes
  useEffect(() => {
    if (user && store) {
      getWishlist(store.id, user.uid).then(setWishlist).catch(() => {});
    } else if (!user) {
      setWishlist([]);
    }
  }, [user, store]);

  async function toggleWishlist(productId: string) {
    if (!user || !store) { router.push(`/${slug}/auth`); return; }
    if (pendingWishlistIds.has(productId)) return;
    setPendingWishlistIds((prev) => new Set(prev).add(productId));
    try {
      if (wishlist.includes(productId)) {
        setWishlist((prev) => prev.filter((id) => id !== productId));
        await removeFromWishlist(store.id, user.uid, productId);
        toast('Removed from wishlist');
      } else {
        setWishlist((prev) => [...prev, productId]);
        await addToWishlist(store.id, user.uid, productId);
        toast.success('Saved to wishlist');
      }
    } finally {
      setPendingWishlistIds((prev) => { const next = new Set(prev); next.delete(productId); return next; });
    }
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const wanted = q.get('template');
    const colours = q.get('brand');
    const looking = !!(wanted || colours);
    if (looking) setPreviewing({ id: wanted, framed: q.has('frame'), brand: colours ? brandFromParam(colours) : null });
    getStoreBySlug(slug).then((s) => {
      setStore(s);
      setStoreLoading(false);
      if (s && !looking) trackEvent(s.id, 'store_view').catch(() => {});
    });
  }, [slug]);

  // The Branding page sends colours here while the vendor is still choosing them
  const framed = !!previewing?.framed;
  useEffect(() => {
    if (!framed) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== 'kuxtoma-brand') return;
      setPreviewing((p) => p && { ...p, brand: cleanBranding(e.data.brand) ?? {} });
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'kuxtoma-ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [framed]);

  // Escape closes the cart drawer
  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setCartOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cartOpen]);

  // Persist cart to localStorage (keyed by slug)
  useEffect(() => {
    const stored = localStorage.getItem(`cart-${slug}`);
    if (stored) setItems(JSON.parse(stored));
  }, [slug]);

  useEffect(() => {
    localStorage.setItem(`cart-${slug}`, JSON.stringify(items));
  }, [items, slug]);

  // A cart line is product + variant + (restaurant) add-on combination.
  const sameLine = (a: CartItem, productId: string, variantId?: string, lineKey?: string) =>
    a.productId === productId && a.variantId === variantId && (a.lineKey ?? '') === (lineKey ?? '');

  function addItem({ quantity: addQty = 1, ...item }: Omit<CartItem, 'quantity'> & { quantity?: number }, quiet = false) {
    setItems((prev) => {
      const existing = prev.find((i) => sameLine(i, item.productId, item.variantId, item.lineKey));
      if (existing) {
        if (existing.quantity + addQty > item.stock) {
          toast.error('Not enough stock');
          return prev;
        }
        return prev.map((i) =>
          sameLine(i, item.productId, item.variantId, item.lineKey)
            ? { ...i, quantity: i.quantity + addQty }
            : i
        );
      }
      return [...prev, { ...item, quantity: addQty }];
    });
    if (store) trackEvent(store.id, 'cart_add', { id: item.productId, name: item.name }).catch(() => {});
    if (!quiet) setCartOpen(true);
  }

  function removeItem(productId: string, variantId?: string, lineKey?: string) {
    setItems((prev) => prev.filter((i) => !sameLine(i, productId, variantId, lineKey)));
  }

  function updateQuantity(productId: string, qty: number, variantId?: string, lineKey?: string) {
    if (qty <= 0) { removeItem(productId, variantId, lineKey); return; }
    setItems((prev) => prev.map((i) =>
      sameLine(i, productId, variantId, lineKey) ? { ...i, quantity: qty } : i
    ));
  }

  function clearCart() { setItems([]); }

  const total = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const count = items.reduce((acc, i) => acc + i.quantity, 0);

  async function handleSignOut() {
    await signOut();
    toast.success('Signed out');
  }

  const template = resolveTemplate(store, previewing?.id);
  const brand = brandVars(previewing?.brand ?? store?.branding, template) as React.CSSProperties;
  const previewName = previewing && !previewing.framed ? (getStoreTemplates(store?.storeType).find((t) => t.id === previewing.id)?.name ?? 'your colours') : undefined;

  if (!storeLoading && !store) {
    return (
      <div className="store-shell min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-4">Store not found</p>
          <Link href="/" className="link-draw text-sm font-medium text-[#0A0A0A]">Back to home</Link>
        </div>
      </div>
    );
  }

  if (!storeLoading && store && store.status !== 'approved') {
    return (
      <div className="store-shell min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373] mb-2">Store unavailable</p>
          <p className="text-sm text-[#737373]">This store is not currently active.</p>
        </div>
      </div>
    );
  }

  return (
    <StoreContext.Provider value={{ store, loading: storeLoading, template, preview: !!previewing }}>
      <WishlistContext.Provider value={{ wishlist, toggle: toggleWishlist, isWishlisted: (id) => wishlist.includes(id), isPending: (id) => pendingWishlistIds.has(id) }}>
      <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, openCart: () => setCartOpen(true), total, count }}>
      <CategoriesContext.Provider value={{ categories, setCategories }}>
        <div ref={shell} className={`store-shell kt kt-${template} ${display.variable} ${serif.variable} ${poster.variable} min-h-screen`} style={brand}>
          {store && <Announcement store={store} />}
          {/* Store header */}
          <StoreHeader store={store} slug={slug} template={template} signedIn={!!user} saved={wishlist.length} count={count} onCart={() => setCartOpen(true)} />

          {/* Category nav bar — populated once child pages load products */}
          <Suspense fallback={null}>
            <CategoryNav />
          </Suspense>

          {/* Main content */}
          {children}

          {/* Cart drawer */}
          {cartOpen && (
            <div className="fixed inset-0 z-50 flex justify-end">
              <div className="modal-scrim absolute inset-0 bg-black/40" onClick={() => setCartOpen(false)} />
              <div role="dialog" aria-modal="true" aria-label="Shopping cart" className="modal-panel relative bg-white w-full xs:max-w-sm sm:max-w-sm flex flex-col border-l border-[#E5E5E5]">
                <div className="h-16 flex items-center justify-between px-6 border-b border-[#E5E5E5]">
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Your cart ({count})</p>
                  <button
                    onClick={() => setCartOpen(false)}
                    aria-label="Close cart"
                    className="-mr-3 grid h-11 w-11 place-items-center text-2xl leading-none text-[#737373] hover:text-[#0A0A0A]"
                  >
                    ×
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-[#E5E5E5]">
                  {items.length === 0 ? (
                    <div className="px-6 py-12 text-center space-y-4">
                      <p className="text-sm text-[#737373]">Your cart is empty.</p>
                      <button
                        onClick={() => { setCartOpen(false); router.push(store?.storeType === 'restaurant' ? `/${slug}` : `/${slug}/shop`); }}
                        className="kt-btn"
                      >
                        {store?.storeType === 'restaurant' ? 'Back to Menu' : 'Continue Shopping'}
                      </button>
                    </div>
                  ) : (
                    items.map((item) => (
                      <div key={`${item.productId}:${item.variantId ?? ''}:${item.lineKey ?? ''}`} className="kt-line">
                        <div className="shot">{item.imageUrl && <Image src={item.imageUrl} alt="" fill className="object-cover" sizes="76px" />}</div>
                        <div className="min-w-0 flex-1">
                          <p className="what">{item.name}</p>
                          {item.variantLabel && <p className="more">{item.variantLabel}</p>}
                          {item.modifiers && item.modifiers.length > 0 && <p className="more">{item.modifiers.map((m) => m.optionName).join(', ')}</p>}
                          {item.note && <p className="more truncate">&ldquo;{item.note}&rdquo;</p>}
                          <div className="row">
                            <span className="qty">
                              <button type="button" onClick={() => updateQuantity(item.productId, item.quantity - 1, item.variantId, item.lineKey)} aria-label={`One less ${item.name}`}>−</button>
                              <span className="tnum">{item.quantity}</span>
                              <button type="button" onClick={() => updateQuantity(item.productId, item.quantity + 1, item.variantId, item.lineKey)} aria-label={`One more ${item.name}`}>+</button>
                            </span>
                            <span className="tnum font-medium">{formatCurrency(item.price * item.quantity)}</span>
                          </div>
                          <button type="button" className="gone" onClick={() => removeItem(item.productId, item.variantId, item.lineKey)} aria-label={`Remove ${item.name} from cart`}>Remove</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {items.length > 0 && (
                  <div className="border-t border-[#E5E5E5] px-6 py-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#737373]">Subtotal</p>
                      <p className="text-sm font-medium tnum text-[#0A0A0A]">{formatCurrency(total)}</p>
                    </div>
                    <button
                      onClick={() => { setCartOpen(false); router.push(`/${slug}/checkout`); }}
                      className="kt-btn w-full"
                    >
                      Proceed to Checkout
                    </button>
                    <button
                      onClick={() => setCartOpen(false)}
                      className="w-full text-center text-[0.75rem] font-medium text-[#737373] hover:text-[#0A0A0A] transition-colors py-1"
                    >
                      {store?.storeType === 'restaurant' ? 'Back to Menu' : 'Continue Shopping'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {previewName && (
          <p role="status" className="kt-note">Preview of {previewName}. Your live website has not changed.</p>
        )}

        {/* Vendor WhatsApp widget: only rendered when the store has a number set.
            Kept clear of the cart drawer, and of the checkout form on small screens. */}
        {store?.whatsappNumber && !cartOpen && !previewing && (
          <div className={`ui-round ${isCheckout ? 'hidden lg:block' : ''}`}>
            <WhatsAppWidget
              phone={store.whatsappNumber}
              name={store.name}
              tagline="Chat with us on WhatsApp"
              greeting={`👋 Hi! I have a question about ${store.name}.`}
            />
          </div>
        )}
      </CategoriesContext.Provider>
      </CartContext.Provider>
      </WishlistContext.Provider>
    </StoreContext.Provider>
  );
}
