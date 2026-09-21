'use client';

import { useEffect, useState } from 'react';
import { getHelpArticles, createHelpArticle, updateHelpArticle, deleteHelpArticle } from '../../../lib/firestore';
import type { HelpArticle } from '../../../lib/types';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../components/ConfirmProvider';

const BLANK: Omit<HelpArticle, 'id' | 'createdAt' | 'updatedAt'> = {
  title: '',
  body: '',
  category: '',
  order: 0,
  isPublished: false,
};

export default function AdminHelpPage() {
  const [articles, setArticles] = useState<HelpArticle[]>([]);
  const [loading, setLoading]   = useState(true);
  const [editing, setEditing]   = useState<HelpArticle | null>(null);
  const [form, setForm]         = useState({ ...BLANK });
  const [saving, setSaving]     = useState(false);
  const confirmDialog = useConfirm();
  const [togglingId, setTogglingId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const data = await getHelpArticles(false);
    setArticles(data);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  function openNew() {
    setEditing(null);
    setForm({ ...BLANK, order: articles.length });
    setShowForm(true);
  }

  function openEdit(article: HelpArticle) {
    setEditing(article);
    setForm({
      title: article.title,
      body: article.body,
      category: article.category,
      order: article.order,
      isPublished: article.isPublished,
    });
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm({ ...BLANK });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) {
      toast.error('Title and body are required');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateHelpArticle(editing.id, form);
        toast.success('Article updated');
      } else {
        await createHelpArticle(form);
        toast.success('Article created');
      }
      closeForm();
      await load();
    } catch {
      toast.error('Failed to save article');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const ok = await confirmDialog({ title: 'Delete Article', message: 'Delete this help article? This cannot be undone.', confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeletingId(id);
    try {
      await deleteHelpArticle(id);
      toast.success('Article deleted');
      await load();
    } catch {
      toast.error('Failed to delete article');
    } finally {
      setDeletingId(null);
    }
  }

  async function togglePublish(article: HelpArticle) {
    if (togglingId) return;
    setTogglingId(article.id);
    try {
      await updateHelpArticle(article.id, { isPublished: !article.isPublished });
      toast.success(article.isPublished ? 'Article unpublished' : 'Article published');
      await load();
    } catch {
      toast.error('Failed to update article');
    } finally {
      setTogglingId('');
    }
  }

  const [seeding, setSeeding] = useState(false);

  async function handleSeed() {
    setSeeding(true);
    try {
      const res = await fetch('/api/admin/seed-help', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(data.message);
      await load();
    } catch (err: any) {
      toast.error(err.message ?? 'Seed failed');
    } finally {
      setSeeding(false);
    }
  }

  const categories = Array.from(new Set(articles.map((a) => a.category))).filter(Boolean);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-ink">Help Articles</h1>
          <p className="text-[11px] text-muted mt-0.5">{articles.length} article{articles.length !== 1 ? 's' : ''} · shown to vendors in the Help Center</p>
        </div>
        <button
          onClick={openNew}
          className="bg-ink text-page px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-ink/90 transition-colors"
        >
          + New Article
        </button>
      </div>

      {/* ── Article form modal ── */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4">
          <div className="absolute inset-0 bg-deep/50" onClick={closeForm} />
          <div className="relative w-full max-w-2xl bg-page shadow-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-hairline">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-ink">
                {editing ? 'Edit Article' : 'New Help Article'}
              </h2>
              <button onClick={closeForm} className="text-muted hover:text-ink transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto">
              <div className="divide-y divide-hairline">

                <div className="px-6 py-4 flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Title *</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="e.g. How do I add products?"
                    className="w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink"
                  />
                </div>

                <div className="px-6 py-4 flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Category</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      placeholder="e.g. Getting Started"
                      list="category-list"
                      className="flex-1 border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink"
                    />
                    <datalist id="category-list">
                      {categories.map((c) => <option key={c} value={c} />)}
                    </datalist>
                  </div>
                </div>

                <div className="px-6 py-4 flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Body *</label>
                  <textarea
                    value={form.body}
                    onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                    rows={8}
                    placeholder="Write the help content here…"
                    className="w-full border border-hairline px-4 py-3 text-sm bg-soft text-ink placeholder:text-muted focus:outline-none focus:border-ink resize-y"
                  />
                </div>

                <div className="px-6 py-4 flex items-center gap-6">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-ink">Order</label>
                    <input
                      type="number"
                      value={form.order}
                      min={0}
                      onChange={(e) => setForm((f) => ({ ...f, order: Number(e.target.value) }))}
                      className="w-20 border border-hairline px-3 py-3 text-sm bg-soft text-ink focus:outline-none focus:border-ink"
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-5">
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, isPublished: !f.isPublished }))}
                      className={`relative w-10 h-5 rounded-full transition-colors ${form.isPublished ? 'bg-ink' : 'bg-hairline'}`}
                    >
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-page shadow transition-transform ${form.isPublished ? 'left-5' : 'left-0.5'}`} />
                    </button>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-ink">
                      {form.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>
                </div>

              </div>

              <div className="px-6 py-4 border-t border-hairline flex items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-ink text-page px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-ink/90 transition-colors disabled:opacity-40 flex items-center gap-2"
                >
                  {saving && <span className="w-3 h-3 border-2 border-page border-t-transparent animate-spin" />}
                  {editing ? 'Save Changes' : 'Create Article'}
                </button>
                <button type="button" onClick={closeForm} className="text-[10px] font-bold uppercase tracking-widest text-muted hover:text-ink transition-colors px-3 py-2.5">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Articles table ── */}
      {loading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : articles.length === 0 ? (
        <div className="border border-hairline bg-page px-8 py-12 text-center">
          <p className="text-sm font-bold text-ink mb-1">No help articles yet</p>
          <p className="text-[12px] text-muted mb-6">Create your first article to populate the vendor Help Center.</p>
          <button
            onClick={handleSeed}
            disabled={seeding}
            className="bg-ink text-page px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-ink/90 transition-colors disabled:opacity-40 flex items-center gap-2 mx-auto"
          >
            {seeding && <span className="w-3 h-3 border-2 border-page border-t-transparent animate-spin" />}
            Seed 7 Demo Articles
          </button>
        </div>
      ) : (
        <div className="border border-hairline bg-page overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-hairline bg-soft">
                <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted">#</th>
                <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted">Title</th>
                <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted hidden sm:table-cell">Category</th>
                <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted">Status</th>
                <th className="text-right px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-muted">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {articles.map((article) => (
                <tr key={article.id} className="hover:bg-soft transition-colors">
                  <td className="px-5 py-3 text-muted text-xs">{article.order}</td>
                  <td className="px-5 py-3 font-medium text-ink max-w-[240px] truncate">{article.title}</td>
                  <td className="px-5 py-3 text-muted text-xs hidden sm:table-cell">{article.category || '—'}</td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => togglePublish(article)}
                      disabled={!!togglingId}
                      className={`px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest disabled:opacity-40 ${
                        article.isPublished
                          ? 'bg-ink text-page hover:bg-ink/90'
                          : 'bg-soft text-muted hover:bg-hairline'
                      } transition-colors`}
                    >
                      {togglingId === article.id ? '…' : article.isPublished ? 'Published' : 'Draft'}
                    </button>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <button
                        onClick={() => openEdit(article)}
                        className="text-[10px] font-bold uppercase tracking-widest text-ink hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(article.id)}
                        disabled={deletingId === article.id}
                        className="text-[10px] font-bold uppercase tracking-widest text-danger-strong hover:underline disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
