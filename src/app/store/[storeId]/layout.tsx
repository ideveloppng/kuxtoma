'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { getStore } from '../../../lib/firestore';
import type { Store, CartItem } from '../../../lib/types';
import { useAuth } from '../../../context/AuthContext';
import { formatCurrency } from '../../../lib/firestore';
import toast from 'react-hot-toast';

// ─── Cart Context ──────────────────────────────────────────────────────────────

interface CartContextValue {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'quantity'>) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, qty: number) => void;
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

// ─── Store Context ─────────────────────────────────────────────────────────────

interface StoreContextValue {
  store: Store | null;
  loading: boolean;
}

const StoreContext = createContext<StoreContextValue>({ store: null, loading: true });
export function useStore() { return useContext(StoreContext); }

// ─── Layout ───────────────────────────────────────────────────────────────────

export default function StoreLayout({ children }: { children: ReactNode }) {
  const params = useParams();
  const storeId = params.storeId as string;
  const { user, profile, signOut } = useAuth();
  const router = useRouter();

  const [store, setStore] = useState<Store | null>(null);
  const [storeLoading, setStoreLoading] = useState(true);
  const [items, setItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    getStore(storeId).then((s) => { setStore(s); setStoreLoading(false); });
  }, [storeId]);

  // Persist cart to localStorage
  useEffect(() => {
    const stored = localStorage.getItem(`cart-${storeId}`);
    if (stored) setItems(JSON.parse(stored));
  }, [storeId]);

  useEffect(() => {
    localStorage.setItem(`cart-${storeId}`, JSON.stringify(items));
  }, [items, storeId]);

  function addItem(item: Omit<CartItem, 'quantity'>) {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === item.productId);
      if (existing) {
        if (existing.quantity >= item.stock) {
          toast.error('Not enough stock');
          return prev;
        }
        return prev.map((i) => i.productId === item.productId ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    toast.success('Added to cart');
  }

  function removeItem(productId: string) {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }

  function updateQuantity(productId: string, qty: number) {
    if (qty <= 0) { removeItem(productId); return; }
    setItems((prev) => prev.map((i) => i.productId === productId ? { ...i, quantity: qty } : i));
  }

  function clearCart() { setItems([]); }

  const total = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const count = items.reduce((acc, i) => acc + i.quantity, 0);

  async function handleSignOut() {
    await signOut();
    toast.success('Signed out');
  }

  if (storeLoading) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <p className="text-[11px] uppercase tracking-widest text-[#737373]">Loading store...</p>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[11px] uppercase tracking-widest text-[#737373] mb-4">Store not found</p>
          <Link href="/" className="text-sm font-bold text-[#0A0A0A] hover:underline">← Back to home</Link>
        </div>
      </div>
    );
  }

  if (store.status !== 'approved') {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[11px] uppercase tracking-widest text-[#737373] mb-2">Store unavailable</p>
          <p className="text-sm text-[#737373]">This store is not currently active.</p>
        </div>
      </div>
    );
  }

  return (
    <StoreContext.Provider value={{ store, loading: storeLoading }}>
      <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, total, count }}>
        <div className="min-h-screen bg-[#F5F5F5]">
          {/* Store header */}
          <header className="bg-white border-b border-[#E5E5E5] sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-3">
              <Link href={`/store/${storeId}`} className="flex items-center gap-2.5 min-w-0">
                {store.logoUrl && (
                  <div className="relative w-7 h-7 flex-shrink-0 overflow-hidden border border-[#E5E5E5]">
                    <Image src={store.logoUrl} alt={store.name} fill className="object-cover" />
                  </div>
                )}
                <span className="text-[13px] font-bold tracking-tighter text-[#0A0A0A] truncate max-w-[120px] sm:max-w-xs">
                  {store.name.toUpperCase()}
                </span>
              </Link>

              <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                {user && profile?.storeId === storeId ? (
                  <>
                    <Link
                      href={`/store/${storeId}/account`}
                      className="hidden sm:block text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                    >
                      Account
                    </Link>
                    <button
                      onClick={handleSignOut}
                      className="hidden sm:block text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                    >
                      Sign Out
                    </button>
                    {/* Mobile: compact account icon */}
                    <Link
                      href={`/store/${storeId}/account`}
                      className="sm:hidden text-[#737373] hover:text-[#0A0A0A] transition-colors"
                      aria-label="Account"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
                      </svg>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href={`/store/${storeId}/auth`}
                      className="hidden sm:block text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                    >
                      Sign In / Register
                    </Link>
                    <Link
                      href={`/store/${storeId}/auth`}
                      className="sm:hidden text-[#737373] hover:text-[#0A0A0A] transition-colors"
                      aria-label="Sign in"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
                      </svg>
                    </Link>
                  </>
                )}

                <button
                  onClick={() => setCartOpen(true)}
                  className="relative bg-black text-white px-3 sm:px-5 py-2 sm:py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors flex items-center gap-1.5"
                >
                  <span>Cart</span>
                  {count > 0 && (
                    <span className="bg-white text-black px-1.5 text-[9px] font-bold">{count}</span>
                  )}
                </button>
              </div>
            </div>
          </header>

          {/* Main content */}
          {children}

          {/* Cart drawer */}
          {cartOpen && (
            <div className="fixed inset-0 z-50 flex justify-end">
              <div className="absolute inset-0 bg-black/40" onClick={() => setCartOpen(false)} />
              <div className="relative bg-white w-full xs:max-w-sm sm:max-w-sm flex flex-col border-l border-[#E5E5E5]">
                <div className="h-16 flex items-center justify-between px-6 border-b border-[#E5E5E5]">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Cart ({count})</p>
                  <button
                    onClick={() => setCartOpen(false)}
                    className="text-[#737373] hover:text-[#0A0A0A] text-xl leading-none"
                  >
                    ×
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-[#E5E5E5]">
                  {items.length === 0 ? (
                    <div className="px-6 py-12 text-center">
                      <p className="text-sm text-[#737373]">Your cart is empty.</p>
                    </div>
                  ) : (
                    items.map((item) => (
                      <div key={item.productId} className="px-6 py-4 flex items-center gap-4">
                        <div className="flex-1">
                          <p className="text-sm font-bold text-[#0A0A0A]">{item.name}</p>
                          <p className="text-[11px] text-[#737373]">{formatCurrency(item.price)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                            className="w-7 h-7 border border-[#E5E5E5] flex items-center justify-center text-sm hover:border-black"
                          >−</button>
                          <span className="text-sm font-bold w-4 text-center">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                            className="w-7 h-7 border border-[#E5E5E5] flex items-center justify-center text-sm hover:border-black"
                          >+</button>
                        </div>
                        <button
                          onClick={() => removeItem(item.productId)}
                          className="text-[#737373] hover:text-red-600 text-sm ml-1"
                        >✕</button>
                      </div>
                    ))
                  )}
                </div>

                {items.length > 0 && (
                  <div className="border-t border-[#E5E5E5] px-6 py-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Subtotal</p>
                      <p className="text-sm font-bold text-[#0A0A0A]">{formatCurrency(total)}</p>
                    </div>
                    <button
                      onClick={() => { setCartOpen(false); router.push(`/store/${storeId}/checkout`); }}
                      className="w-full bg-black text-white py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors"
                    >
                      Proceed to Checkout
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </CartContext.Provider>
    </StoreContext.Provider>
  );
}
