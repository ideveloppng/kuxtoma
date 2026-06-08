'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../../context/AuthContext';
import {
  getStoreByVendorId,
  getProductsForStore,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
} from '../../../lib/firestore';
import type { Store, Product, Category } from '../../../lib/types';
import Table from '../../../components/Table';
import Button from '../../../components/Button';
import { Input, Textarea } from '../../../components/Input';
import Badge from '../../../components/Badge';
import { formatCurrency, formatDate } from '../../../lib/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../../../config/firebase';
import toast from 'react-hot-toast';
import Image from 'next/image';

type Mode = 'list' | 'new' | 'edit';

const emptyForm = {
  name: '', description: '', price: '', stock: '', category: '', sku: '',
};

export default function VendorProductsPage() {
  const { user } = useAuth();
  const [store, setStore]       = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading]   = useState(true);
  const [mode, setMode] = useState<Mode>('list');
  const [editTarget, setEditTarget] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  function openNew() {
    setForm(emptyForm);
    setImageFiles([]);
    setEditTarget(null);
    setMode('new');
  }

  function openEdit(product: Product) {
    setForm({
      name: product.name,
      description: product.description,
      price: String(product.price),
      stock: String(product.stock),
      category: product.category ?? '',
      sku: product.sku ?? '',
    });
    setImageFiles([]);
    setEditTarget(product);
    setMode('edit');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSubmitting(true);

    try {
      // Upload new images
      let imageUrls: string[] = editTarget?.imageUrls ?? [];
      if (imageFiles.length > 0) {
        const uploads = await Promise.all(
          imageFiles.map(async (f) => {
            const r = ref(storage, `products/${store.id}/${Date.now()}-${f.name}`);
            await uploadBytes(r, f);
            return getDownloadURL(r);
          })
        );
        imageUrls = [...imageUrls, ...uploads];
      }

      const data = {
        storeId: store.id,
        name: form.name,
        description: form.description,
        price: parseFloat(form.price),
        stock: parseInt(form.stock, 10),
        imageUrls,
        category: form.category,
        sku: form.sku,
        isActive: true,
      };

      if (mode === 'edit' && editTarget) {
        await updateProduct(store.id, editTarget.id, data);
        setProducts((prev) => prev.map((p) => p.id === editTarget.id ? { ...p, ...data } : p));
        toast.success('Product updated');
      } else {
        const id = await createProduct(data);
        setProducts((prev) => [{ id, ...data } as Product, ...prev]);
        toast.success('Product created');
      }
      setMode('list');
    } catch {
      toast.error('Failed to save product');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(product: Product) {
    if (!confirm(`Delete "${product.name}"?`)) return;
    setDeletingId(product.id);
    try {
      await deleteProduct(store!.id, product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      toast.success('Product deleted');
    } catch {
      toast.error('Failed to delete product');
    } finally {
      setDeletingId(null);
    }
  }

  async function toggleActive(product: Product) {
    await updateProduct(store!.id, product.id, { isActive: !product.isActive });
    setProducts((prev) => prev.map((p) => p.id === product.id ? { ...p, isActive: !p.isActive } : p));
  }

  const columns = [
    {
      key: 'product',
      header: 'Product',
      render: (p: Product) => (
        <div className="flex items-center gap-3">
          {p.imageUrls[0] ? (
            <div className="w-10 h-10 border border-[#E5E5E5] overflow-hidden flex-shrink-0 relative">
              <Image src={p.imageUrls[0]} alt={p.name} fill className="object-cover" />
            </div>
          ) : (
            <div className="w-10 h-10 border border-[#E5E5E5] bg-[#F5F5F5] flex-shrink-0" />
          )}
          <div>
            <p className="font-bold text-[#0A0A0A]">{p.name}</p>
            {p.sku && <p className="text-[11px] text-[#737373]">SKU: {p.sku}</p>}
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      render: (p: Product) => <span className="font-bold">{formatCurrency(p.price)}</span>,
    },
    {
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
      header: 'Status',
      render: (p: Product) => (
        <button onClick={() => toggleActive(p)}>
          <Badge variant={p.isActive ? 'active' : 'neutral'}>{p.isActive ? 'Active' : 'Inactive'}</Badge>
        </button>
      ),
    },
    {
      key: 'created',
      header: 'Added',
      render: (p: Product) => <span className="text-[#737373]">{formatDate(p.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (p: Product) => (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => openEdit(p)}>Edit</Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => handleDelete(p)}
            loading={deletingId === p.id}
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
          <button
            onClick={() => setMode('list')}
            className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
          >
            ← Back
          </button>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">
            {mode === 'edit' ? 'Edit Product' : 'New Product'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-5 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">Product Details</p>
          </div>
          <div className="px-6 py-5 space-y-4">
            <Input label="Product Name" required placeholder="e.g. Premium Cotton T-Shirt" value={form.name} onChange={(e) => set('name', e.target.value)} />
            <Textarea label="Description" placeholder="Describe your product..." value={form.description} onChange={(e) => set('description', e.target.value)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Price (₦)" type="number" min="0" step="0.01" required placeholder="0.00" value={form.price} onChange={(e) => set('price', e.target.value)} />
              <Input label="Stock Quantity" type="number" min="0" required placeholder="0" value={form.stock} onChange={(e) => set('stock', e.target.value)} />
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
              <Input label="SKU (optional)" placeholder="e.g. TSH-001" value={form.sku} onChange={(e) => set('sku', e.target.value)} />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                Product Images
              </label>
              {editTarget && editTarget.imageUrls.length > 0 && (
                <div className="flex gap-2 mb-2 flex-wrap">
                  {editTarget.imageUrls.map((url, i) => (
                    <div key={i} className="relative w-16 h-16 border border-[#E5E5E5]">
                      <Image src={url} alt="" fill className="object-cover" />
                    </div>
                  ))}
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => setImageFiles(Array.from(e.target.files ?? []))}
                className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black file:mr-4 file:border-0 file:bg-black file:text-white file:text-[10px] file:font-bold file:uppercase file:tracking-widest file:px-3 file:py-1"
              />
              {imageFiles.length > 0 && (
                <p className="text-[11px] text-[#737373]">{imageFiles.length} file(s) selected</p>
              )}
            </div>
          </div>

          <div className="px-6 py-5 border-t border-[#E5E5E5] flex items-center gap-3">
            <Button type="submit" loading={submitting}>
              {mode === 'edit' ? 'Save Changes' : 'Create Product'}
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
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Products</h2>
        </div>
        <Button onClick={openNew} disabled={store?.status !== 'approved'}>+ Add Product</Button>
      </div>

      {store?.status !== 'approved' && (
        <div className="border border-amber-400 bg-amber-50 px-5 py-3">
          <p className="text-sm text-amber-700">Your store must be approved before you can add products.</p>
        </div>
      )}

      <Table columns={columns} data={products} loading={loading} emptyMessage="No products yet. Add your first product." />
    </div>
  );
}
