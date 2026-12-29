'use client';

import { createContext, useContext, useState, useEffect, ReactNode, Suspense } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import CategoryNav from './CategoryNav';
import Link from 'next/link';
import Image from 'next/image';
import { getStoreBySlug, getWishlist, addToWishlist, removeFromWishlist, trackEvent } from '../../../lib/firestore';
import type { Store, CartItem } from '../../../lib/types';
import { useAuth } from '../../../context/AuthContext';
import { formatCurrency } from '../../../lib/firestore';
import WhatsAppWidget from '../../../components/WhatsAppWidget';
import toast from 'react-hot-toast';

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
}

const StoreContext = createContext<StoreContextValue>({ store: null, loading: true });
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
  const isCheckout = usePathname()?.endsWith('/checkout') ?? false;
  const slug = params.slug as string;
  const { user, profile, signOut } = useAuth();
  const router = useRouter();

  const [store, setStore] = useState<Store | null>(null);
  const [storeLoading, setStoreLoading] = useState(true);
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
    getStoreBySlug(slug).then((s) => {
      setStore(s);
      setStoreLoading(false);
      if (s) trackEvent(s.id, 'store_view').catch(() => {});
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
    <StoreContext.Provider value={{ store, loading: storeLoading }}>
      <WishlistContext.Provider value={{ wishlist, toggle: toggleWishlist, isWishlisted: (id) => wishlist.includes(id), isPending: (id) => pendingWishlistIds.has(id) }}>
      <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, total, count }}>
      <CategoriesContext.Provider value={{ categories, setCategories }}>
        <div className="store-shell min-h-screen bg-[#F5F5F5]">
          {/* Store header */}
          <header className="bg-white border-b border-[#E5E5E5] sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-3">
              <Link href={`/${slug}`} className="flex items-center gap-2.5 min-w-0">
                {store?.logoUrl ? (
                  <div className="relative w-8 h-8 flex-shrink-0 overflow-hidden rounded-full border border-[#E5E5E5]">
                    <Image src={store.logoUrl} alt={store.name} fill className="object-cover" />
                  </div>
                ) : store ? (
                  <span className="text-[13px] font-medium tracking-tight text-[#0A0A0A] truncate max-w-[120px] sm:max-w-xs">
                    {store.name.toUpperCase()}
                  </span>
                ) : (
                  <div className="h-4 w-24 rounded-full bg-[#F0F0F0] animate-pulse" />
                )}
              </Link>

              <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                {/* My Orders / Sign In */}
                <Link
                  href={user ? `/${slug}/account?tab=orders` : `/${slug}/auth`}
                  className="flex items-center gap-1.5 text-[#737373] hover:text-[#0A0A0A] transition-colors px-2 py-2"
                  aria-label={user ? 'My Orders' : 'Sign in'}
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
                  </svg>
                  <span className="hidden sm:inline text-[0.75rem] font-medium">
                    {user ? 'My Orders' : 'Sign In'}
                  </span>
                </Link>

                {/* Wishlist icon — only when signed in */}
                {user && (
                  <Link
                    href={`/${slug}/account?tab=wishlist`}
                    className="relative p-2 text-[#737373] hover:text-[#0A0A0A] transition-colors"
                    aria-label="Wishlist"
                  >
                    <svg width="19" height="19" viewBox="0 0 24 24"
                      fill={wishlist.length > 0 ? '#0A0A0A' : 'none'}
                      stroke="currentColor" strokeWidth="1.5">
                      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
                    </svg>
                    {wishlist.length > 0 && (
                      <span className="absolute top-0.5 right-0.5 bg-accent text-white text-[0.5rem] w-[14px] h-[14px] flex items-center justify-center font-medium rounded-full leading-none">
                        {wishlist.length > 9 ? '9+' : wishlist.length}
                      </span>
                    )}
                  </Link>
                )}

                {/* Cart icon */}
                <button
                  onClick={() => setCartOpen(true)}
                  className="relative p-2 text-[#737373] hover:text-[#0A0A0A] transition-colors"
                  aria-label="Cart"
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                    <line x1="3" y1="6" x2="21" y2="6"/>
                    <path d="M16 10a4 4 0 01-8 0"/>
                  </svg>
                  {count > 0 && (
                    <span className="absolute top-0.5 right-0.5 bg-accent text-white text-[0.5rem] w-[14px] h-[14px] flex items-center justify-center font-medium rounded-full leading-none">
                      {count > 9 ? '9+' : count}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </header>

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

        {/* Vendor WhatsApp widget: only rendered when the store has a number set.
            Kept clear of the cart drawer, and of the checkout form on small screens. */}
        {store?.whatsappNumber && !cartOpen && (
          <div className={isCheckout ? 'hidden lg:block' : undefined}>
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
