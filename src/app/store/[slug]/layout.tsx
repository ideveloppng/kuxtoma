'use client';

import { createContext, useContext, useState, useEffect, useRef, ReactNode, Suspense } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import CategoryNav from './CategoryNav';
import StoreHeader from './StoreHeader';
import Link from 'next/link';
import { getStoreBySlug, getWishlist, addToWishlist, removeFromWishlist, trackEvent } from '../../../lib/firestore';
import type { Store, CartItem } from '../../../lib/types';
import { useAuth } from '../../../context/AuthContext';
import { formatCurrency } from '../../../lib/firestore';
import WhatsAppWidget from '../../../components/WhatsAppWidget';
import toast from 'react-hot-toast';
import useSlidingRows from '../../../components/dash/useSlidingRows';
import { display } from '../../../components/home/font';
import { getStoreTemplates, resolveTemplate } from '../../../lib/storeTemplates';
import './store.css';

// ─── Cart Context ──────────────────────────────────────────────────────────────

interface CartContextValue {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => void;
  removeItem: (productId: string, variantId?: string, lineKey?: string) => void;
  updateQuantity: (productId: string, qty: number, variantId?: string, lineKey?: string) => void;
  clearCart: () => void;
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
  const isCheckout = pathname.endsWith('/checkout');
  const slug = params.slug as string;
  const { user, profile, signOut } = useAuth();
  const router = useRouter();

  const [store, setStore] = useState<Store | null>(null);
  const [storeLoading, setStoreLoading] = useState(true);
  // Category tabs and product rows: swipe with a finger or drag with a mouse, in every template
  const shell = useRef<HTMLDivElement>(null);
  useSlidingRows(shell, `${pathname}${store ? '' : ' loading'}`);
  // ?template=studio shows that design without saving it. ?frame hides the note, for the small pictures on the vendor's page.
  const [previewing, setPreviewing] = useState<{ id: string; framed: boolean } | null>(null);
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
    if (wanted) setPreviewing({ id: wanted, framed: q.has('frame') });
    getStoreBySlug(slug).then((s) => {
      setStore(s);
      setStoreLoading(false);
      if (s && !wanted) trackEvent(s.id, 'store_view').catch(() => {});
    });
  }, [slug]);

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

  function addItem({ quantity: addQty = 1, ...item }: Omit<CartItem, 'quantity'> & { quantity?: number }) {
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
    setCartOpen(true);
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
  const previewName = previewing && !previewing.framed ? getStoreTemplates(store?.storeType).find((t) => t.id === previewing.id)?.name : undefined;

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
      <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, total, count }}>
      <CategoriesContext.Provider value={{ categories, setCategories }}>
        <div ref={shell} className={`store-shell kt kt-${template} ${display.variable} min-h-screen`}>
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
                  <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">Cart ({count})</p>
                  <button
                    onClick={() => setCartOpen(false)}
                    aria-label="Close cart"
                    className="text-[#737373] hover:text-[#0A0A0A] text-xl leading-none"
                  >
                    ×
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-[#E5E5E5]">
                  {items.length === 0 ? (
                    <div className="px-6 py-12 text-center space-y-4">
                      <p className="text-sm text-[#737373]">Your cart is empty.</p>
                      <button
                        onClick={() => { setCartOpen(false); router.push(`/${slug}/shop`); }}
                        className="rounded-full bg-black text-white px-6 py-2.5 text-[0.75rem] font-medium hover:opacity-90 transition-opacity"
                      >
                        {store?.storeType === 'restaurant' ? 'Back to Menu' : 'Continue Shopping'}
                      </button>
                    </div>
                  ) : (
                    items.map((item) => (
                      <div key={`${item.productId}:${item.variantId ?? ''}:${item.lineKey ?? ''}`} className="px-6 py-4 flex items-center gap-4">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#0A0A0A] truncate">{item.name}</p>
                          {item.variantLabel && (
                            <p className="text-[0.75rem] text-[#737373]">{item.variantLabel}</p>
                          )}
                          {item.modifiers && item.modifiers.length > 0 && (
                            <p className="text-[0.75rem] text-[#737373] leading-snug">{item.modifiers.map((m) => m.optionName).join(', ')}</p>
                          )}
                          {item.note && <p className="text-[0.75rem] text-[#737373] italic truncate">&ldquo;{item.note}&rdquo;</p>}
                          <p className="text-[0.75rem] text-[#737373]">{formatCurrency(item.price)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateQuantity(item.productId, item.quantity - 1, item.variantId, item.lineKey)}
                            className="w-7 h-7 rounded-full border border-[#E5E5E5] flex items-center justify-center text-sm hover:border-black"
                          >−</button>
                          <span className="text-sm font-medium w-4 text-center tnum">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.productId, item.quantity + 1, item.variantId, item.lineKey)}
                            className="w-7 h-7 rounded-full border border-[#E5E5E5] flex items-center justify-center text-sm hover:border-black"
                          >+</button>
                        </div>
                        <button
                          onClick={() => removeItem(item.productId, item.variantId, item.lineKey)}
                          aria-label={`Remove ${item.name} from cart`}
                          className="text-[#737373] hover:text-red-600 text-sm ml-1"
                        >✕</button>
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
                      className="w-full rounded-full bg-black text-white py-3 text-[0.75rem] font-medium hover:opacity-90 transition-opacity"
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
