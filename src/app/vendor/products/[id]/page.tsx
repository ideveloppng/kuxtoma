'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Badge, { orderStatusBadge } from '../../../../components/Badge';
import Button from '../../../../components/Button';
import { useConfirm } from '../../../../components/ConfirmProvider';
import PageLoader from '../../../../components/PageLoader';
import { Facts, type Fact } from '../../../../components/dash/View';
import Stats from '../../../../components/dash/Stats';
import { IconArrowLeft, IconBox, IconCart, IconEye, IconStar, IconWallet } from '../../../../components/vendor/icons';
import { useAuth } from '../../../../context/AuthContext';
import {
  deleteProduct,
  formatCurrency,
  formatDate,
  getAnalytics,
  getOrdersForStore,
  getProduct,
  getProductReviews,
  getStoreByVendorId,
  updateProduct,
  type DailyAnalytics,
} from '../../../../lib/firestore';
import { DIETARY_TAGS } from '../../../../lib/restaurant';
import { LOW_STOCK, optionsOut } from '../../../../lib/stock';
import type { Order, Product, ProductReview, Store } from '../../../../lib/types';

/** Orders that count as a sale. Unpaid and cancelled ones do not. */
const SOLD = ['paid', 'processing', 'ready', 'shipped', 'delivered'];

/** One product as the vendor sees it: pictures, price, stock, options, sales and reviews. */
export default function VendorProductPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const [store, setStore] = useState<Store | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [days, setDays] = useState<DailyAnalytics[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'failed'>('loading');
  const [picture, setPicture] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    let gone = false;
    (async () => {
      try {
        const s = await getStoreByVendorId(user.uid);
        const p = s && (await getProduct(s.id, id));
        if (gone) return;
        if (!s || !p) { setState('missing'); return; }
        // The page still opens if one of these cannot be read.
        const [o, a, r] = await Promise.allSettled([getOrdersForStore(s.id), getAnalytics(s.id, 30), getProductReviews(s.id, id)]);
        if (gone) return;
        setStore(s);
        setProduct(p);
        if (o.status === 'fulfilled') setOrders(o.value);
        if (a.status === 'fulfilled') setDays(a.value);
        if (r.status === 'fulfilled') setReviews(r.value);
        setState('ready');
      } catch {
        if (!gone) setState('failed');
      }
    })();
    return () => { gone = true; };
  }, [user, id]);

  if (state === 'loading') return <div className="flex justify-center py-24"><PageLoader /></div>;
  if (!product || !store) {
    return (
      <div className="kd-card grid justify-items-center gap-5 px-6 py-16 text-center">
        <h1 className="kd-title">{state === 'failed' ? 'This did not load' : 'Product not found'}</h1>
        <p className="text-muted">{state === 'failed' ? 'Check your connection, then try again.' : 'It may have been deleted.'}</p>
        <Link href="/vendor/products" className="btn btn-primary btn-md"><span className="btn-label">Back to products</span></Link>
      </div>
    );
  }

  const isRestaurant = store.storeType === 'restaurant';
  const noun = isRestaurant ? 'Menu Item' : 'Product';
  const tracksStock = !isRestaurant && product.trackStock !== false;
  const out = optionsOut(product);
  const variants = product.variants ?? [];
  const groups = product.modifierGroups ?? [];
  const tags = DIETARY_TAGS.filter((t) => product.dietaryTags?.includes(t.value));

  const withProduct = orders.filter((o) => o.items.some((item) => item.productId === product.id));
  const soldLines = withProduct.filter((o) => SOLD.includes(o.status)).flatMap((o) => o.items.filter((item) => item.productId === product.id));
  const unitsSold = soldLines.reduce((sum, item) => sum + item.quantity, 0);
  const earned = soldLines.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const views = days.reduce((sum, d) => sum + (d.productViews?.[product.id]?.count ?? 0), 0);
  const adds = days.reduce((sum, d) => sum + (d.cartAdds?.[product.id]?.count ?? 0), 0);

  const shopUrl = store.customDomainStatus === 'active' && store.customDomain
    ? `https://${store.customDomain}/product/${product.id}`
    : store.subdomain
    ? `https://${store.subdomain}.kuxtoma.com/product/${product.id}`
    : `/${store.slug}/product/${product.id}`;

  const facts: Fact[] = [
    ['Category', product.category || 'None'],
    ['SKU', product.sku],
    ['Ready in', product.prepTimeMins !== undefined ? `${product.prepTimeMins} minutes` : undefined],
    ['Dietary', tags.map((t) => t.label).join(', ')],
    ['Featured', product.isFeatured ? 'Yes' : 'No'],
    ['Added', formatDate(product.createdAt)],
    ['Last changed', formatDate(product.updatedAt)],
  ];

  async function change(data: Partial<Product>, done: string) {
    if (saving) return;
    setSaving(true);
    try {
      await updateProduct(store!.id, product!.id, data);
      setProduct((p) => p && { ...p, ...data });
      toast.success(done);
    } catch {
      toast.error('That did not save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    const ok = await confirmDialog({ title: `Delete ${noun}`, message: `Delete "${product!.name}"?`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setSaving(true);
    try {
      await deleteProduct(store!.id, product!.id);
      toast.success(`${noun} deleted`);
      router.replace('/vendor/products');
    } catch {
      toast.error(`Failed to delete ${noun.toLowerCase()}`);
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Link href="/vendor/products" className="kd-crumb"><IconArrowLeft size={18} /> {isRestaurant ? 'Menu' : 'Products'}</Link>

      <section className="kd-card kd-product">
        <div className="kd-photos">
          <div>
            {product.imageUrls[picture] ? (
              <Image src={product.imageUrls[picture]} alt={product.name} fill sizes="(min-width: 64rem) 30rem, 92vw" priority />
            ) : (
              <p>No picture yet</p>
            )}
          </div>
          {product.imageUrls.length > 1 && (
            <ul>
              {product.imageUrls.map((url, i) => (
                <li key={url}>
                  <button type="button" onClick={() => setPicture(i)} aria-label={`Picture ${i + 1}`} aria-pressed={i === picture}>
                    <Image src={url} alt="" fill sizes="72px" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="kd-about">
          <div className="flex flex-wrap gap-2">
            <Badge variant={product.isActive ? 'active' : 'neutral'}>{product.isActive ? 'Showing in store' : 'Hidden'}</Badge>
            {isRestaurant && <Badge variant={product.isSoldOut ? 'error' : 'active'}>{product.isSoldOut ? 'Sold out today' : 'Available today'}</Badge>}
            {tracksStock && (
              <Badge variant={product.stock <= 0 ? 'error' : product.stock <= LOW_STOCK || out > 0 ? 'warning' : 'neutral'}>
                {product.stock <= 0 ? 'Out of stock' : `${product.stock} left`}
              </Badge>
            )}
          </div>
          <h1 className="kd-title">{product.name}</h1>
          <p className="kd-price">
            {formatCurrency(product.salePrice ?? product.price)}
            {product.salePrice !== undefined && <s>{formatCurrency(product.price)}</s>}
          </p>
          <p className="kd-words">{product.description || 'No description yet.'}</p>
          <div className="kd-actions">
            <Link href={`/vendor/products?edit=${product.id}`} className="btn btn-primary btn-md"><span className="btn-label">Edit</span></Link>
            {product.isActive && store.status === 'approved' && (
              <Link href={shopUrl} target="_blank" className="btn btn-secondary btn-md"><span className="btn-label">View in store</span></Link>
            )}
            <Button variant="secondary" disabled={saving} onClick={() => change({ isActive: !product.isActive }, product.isActive ? 'Hidden from your store' : 'Showing in your store')}>
              {product.isActive ? 'Hide' : 'Show in store'}
            </Button>
            {isRestaurant && (
              <Button variant="secondary" disabled={saving} onClick={() => change({ isSoldOut: !product.isSoldOut }, product.isSoldOut ? 'Available again' : 'Marked as sold out')}>
                {product.isSoldOut ? 'Mark available' : 'Mark sold out'}
              </Button>
            )}
            <Button variant="destructive" disabled={saving} onClick={remove}>Delete</Button>
          </div>
        </div>
      </section>

      <Stats
        items={[
          tracksStock
            ? { label: 'In stock', value: product.stock, sub: out > 0 ? `${out} option${out > 1 ? 's' : ''} finished` : product.stock <= 0 ? 'Time to restock' : product.stock <= LOW_STOCK ? 'Running low' : 'Enough for now', icon: <IconBox size={19} />, tone: 'green' }
            : { label: 'Rating', value: product.reviewCount ? (product.avgRating ?? 0).toFixed(1) : '—', sub: `${product.reviewCount ?? 0} review${product.reviewCount === 1 ? '' : 's'}`, icon: <IconStar size={19} />, tone: 'green' },
          { label: 'Sold', value: unitsSold, sub: `In ${withProduct.length} order${withProduct.length === 1 ? '' : 's'}`, icon: <IconCart size={19} />, tone: 'blue' },
          { label: 'Earned', value: formatCurrency(earned), sub: 'Paid orders only', icon: <IconWallet size={19} />, tone: 'violet' },
          { label: 'Views', value: views, sub: `${adds} added to cart, 30 days`, icon: <IconEye size={19} />, tone: 'amber' },
        ]}
      />

      <div className="kd-two">
        {variants.length > 0 && (
          <section className="kd-card">
            <div className="kd-card-head"><h2>Options</h2></div>
            <ul className="kd-list">
              {variants.map((v) => (
                <li key={v.id}>
                  <span>{Object.entries(v.options).map(([name, value]) => `${name}: ${value}`).join(', ')}</span>
                  <b>{formatCurrency(v.price ?? product.salePrice ?? product.price)}</b>
                  <Badge variant={v.stock <= 0 ? 'error' : v.stock <= LOW_STOCK ? 'warning' : 'neutral'}>{v.stock <= 0 ? 'Finished' : `${v.stock} left`}</Badge>
                </li>
              ))}
            </ul>
          </section>
        )}

        {groups.map((group) => (
          <section key={group.id} className="kd-card">
            <div className="kd-card-head"><h2>{group.name}</h2><span className="text-muted">{group.required ? 'Must choose' : 'Optional'}</span></div>
            <ul className="kd-list">
              {group.options.map((option) => (
                <li key={option.id}>
                  <span>{option.name}</span>
                  <b>{option.price > 0 ? `+${formatCurrency(option.price)}` : 'Included'}</b>
                  {option.isSoldOut && <Badge variant="error">Sold out</Badge>}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <Facts title="Details" rows={facts}>
          {product.videoUrl && <a href={product.videoUrl} target="_blank" rel="noopener noreferrer" className="link-draw mx-6 mb-6 inline-block">Watch the video</a>}
        </Facts>

        <section className="kd-card">
          <div className="kd-card-head">
            <h2>Orders with this {isRestaurant ? 'item' : 'product'}</h2>
            {withProduct.length > 0 && <Link href="/vendor/orders" className="link-draw text-sm text-muted">All orders</Link>}
          </div>
          {withProduct.length === 0 ? (
            <p className="px-6 pb-10 pt-6 text-muted">Nobody has ordered it yet.</p>
          ) : (
            <div className="kd-rows">
              {withProduct.slice(0, 5).map((order) => (
                <Link key={order.id} href={`/vendor/orders?id=${order.id}`}>
                  <i>{order.customerName.slice(0, 1)}</i>
                  <span>
                    <b>{order.customerName}</b>
                    <small>{order.items.filter((item) => item.productId === product.id).reduce((sum, item) => sum + item.quantity, 0)} bought, {formatDate(order.createdAt)}</small>
                  </span>
                  <span><Badge variant={orderStatusBadge(order.status)}>{order.status.replace('_', ' ')}</Badge></span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="kd-card">
          <div className="kd-card-head">
            <h2>Reviews</h2>
            {reviews.length > 0 && <span className="text-muted">{(product.avgRating ?? 0).toFixed(1)} out of 5</span>}
          </div>
          {reviews.length === 0 ? (
            <p className="px-6 pb-10 pt-6 text-muted">No reviews yet.</p>
          ) : (
            <ul className="kd-reviews">
              {reviews.slice(0, 4).map((review) => (
                <li key={review.id}>
                  <p><b>{review.customerName}</b><span>{review.rating} out of 5</span></p>
                  {review.comment && <p>{review.comment}</p>}
                  <small>{formatDate(review.createdAt)}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
