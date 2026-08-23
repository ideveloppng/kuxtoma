'use client';

import { useState } from 'react';
import {
  updateEmailTemplate, createEmailTemplate, deleteEmailTemplate,
} from '../../../../lib/firestore';
import { SEGMENT_LABELS, SEGMENT_KEYS } from '../../../../lib/emailSegments';
import type { EmailTemplate } from '../../../../lib/types';
import Button from '../../../../components/Button';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../../components/ConfirmProvider';

interface Props {
  templates: EmailTemplate[];
  onUpdated: (t: EmailTemplate) => void;
  onCreated: (t: EmailTemplate) => void;
  onDeleted: (id: string) => void;
}

const EMPTY_NEW = {
  name: '', segment: 'all', subject: '', body: '',
};

export default function TemplatesTab({ templates, onUpdated, onCreated, onDeleted }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [edits, setEdits]     = useState<Record<string, Partial<EmailTemplate>>>({});
  const [savingId, setSavingId]   = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const confirmDialog = useConfirm();
  const [newForm, setNewForm]   = useState(EMPTY_NEW);
  const [creating, setCreating]   = useState(false);

  // ── Edit helpers ─────────────────────────────────────────────────────────────

  function getEdit(t: EmailTemplate) {
    return { name: t.name, segment: t.segment, subject: t.subject, body: t.body, ...edits[t.id] };
  }

  function setField(id: string, field: keyof typeof EMPTY_NEW, value: string) {
    setEdits((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  }

  function isDirty(t: EmailTemplate) {
    const e = edits[t.id];
    if (!e) return false;
    return (e.name !== undefined && e.name !== t.name)
      || (e.segment !== undefined && e.segment !== t.segment)
      || (e.subject !== undefined && e.subject !== t.subject)
      || (e.body !== undefined && e.body !== t.body);
  }

  function discard(id: string) {
    setEdits((prev) => { const n = { ...prev }; delete n[id]; return n; });
  }

  // ── Save ─────────────────────────────────────────────────────────────────────

  async function handleSave(t: EmailTemplate) {
    const e = getEdit(t);
    if (!e.subject?.trim() || !e.body?.trim() || !e.name?.trim()) {
      toast.error('Name, subject, and body are required');
      return;
    }
    setSavingId(t.id);
    try {
      await updateEmailTemplate(t.id, { name: e.name, segment: e.segment, subject: e.subject, body: e.body });
      onUpdated({ ...t, name: e.name!, segment: e.segment!, subject: e.subject!, body: e.body! });
      discard(t.id);
      toast.success('Template saved');
    } catch {
      toast.error('Failed to save template');
    } finally {
      setSavingId(null);
    }
  }

  // ── Delete ───────────────────────────────────────────────────────────────────

  async function handleDelete(t: EmailTemplate) {
    const ok = await confirmDialog({ title: 'Delete Template', message: `Delete "${t.name}"? This cannot be undone.`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeletingId(t.id);
    try {
      await deleteEmailTemplate(t.id);
      onDeleted(t.id);
      if (expandedId === t.id) setExpandedId(null);
      toast.success('Template deleted');
    } catch {
      toast.error('Failed to delete template');
    } finally {
      setDeletingId(null);
    }
  }

  // ── Create ───────────────────────────────────────────────────────────────────

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newForm.name.trim() || !newForm.subject.trim() || !newForm.body.trim()) {
      toast.error('Name, subject, and body are required');
      return;
    }
    setCreating(true);
    try {
      const nextOrder = Math.max(0, ...templates.map((t) => t.sortOrder)) + 1;
      const id = await createEmailTemplate({
        name:      newForm.name.trim(),
        segment:   newForm.segment,
        subject:   newForm.subject.trim(),
        body:      newForm.body.trim(),
        sortOrder: nextOrder,
      });
      onCreated({
        id,
        name:      newForm.name.trim(),
        segment:   newForm.segment,
        subject:   newForm.subject.trim(),
        body:      newForm.body.trim(),
        sortOrder: nextOrder,
        createdAt: null as never,
        updatedAt: null as never,
      });
      setNewForm(EMPTY_NEW);
      setShowCreate(false);
      toast.success('Template created');
    } catch {
      toast.error('Failed to create template');
    } finally {
      setCreating(false);
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
          {templates.length} template{templates.length !== 1 ? 's' : ''} · click to expand and edit
        </p>
        <button
          onClick={() => { setShowCreate((v) => !v); }}
          className="bg-accent text-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent/80 transition-colors"
        >
          {showCreate ? 'Cancel' : '+ New Template'}
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="border border-accent/30 bg-accent/5">
          <div className="px-5 py-4 border-b border-accent/20">
            <p className="text-[10px] font-bold uppercase tracking-widest text-accent">New Template</p>
          </div>
          <div className="px-5 py-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Template Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Product Launch Announcement"
                  value={newForm.name}
                  onChange={(e) => setNewForm((p) => ({ ...p, name: e.target.value }))}
                  className="border border-[#E5E5E5] px-4 py-2.5 text-sm bg-white text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Default Segment</label>
                <select
                  value={newForm.segment}
                  onChange={(e) => setNewForm((p) => ({ ...p, segment: e.target.value }))}
                  className="border border-[#E5E5E5] px-4 py-2.5 text-sm bg-white text-[#0A0A0A] focus:outline-none focus:border-black"
                >
                  {SEGMENT_KEYS.filter((k) => k !== 'individual').map((k) => (
                    <option key={k} value={k}>{SEGMENT_LABELS[k]}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Subject</label>
              <input
                type="text"
                required
                placeholder="Email subject line"
                value={newForm.subject}
                onChange={(e) => setNewForm((p) => ({ ...p, subject: e.target.value }))}
                className="border border-[#E5E5E5] px-4 py-2.5 text-sm bg-white text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                Body
                <span className="ml-2 font-normal normal-case tracking-normal text-[11px] text-[#737373]">
                  — use {'{{first_name}} {{store_name}} {{store_url}} {{dashboard_url}}'}
                </span>
              </label>
              <textarea
                required
                placeholder="Write your email body here…"
                value={newForm.body}
                onChange={(e) => setNewForm((p) => ({ ...p, body: e.target.value }))}
                rows={10}
                className="border border-[#E5E5E5] px-4 py-3 text-sm bg-white text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors resize-y font-mono"
              />
            </div>
          </div>
          <div className="px-5 py-4 border-t border-accent/20">
            <Button type="submit" loading={creating}>Save Template</Button>
          </div>
        </form>
      )}

      {/* Template list */}
      {templates.map((t) => {
        const open  = expandedId === t.id;
        const edit  = getEdit(t);
        const dirty = isDirty(t);

        return (
          <div key={t.id} className="border border-[#E5E5E5] bg-white">
            {/* Row header */}
            <div className="flex items-center gap-3 pr-3">
              <button
                onClick={() => setExpandedId(open ? null : t.id)}
                className="flex-1 px-5 py-4 flex items-center gap-3 text-left hover:bg-[#FAFAFA] transition-colors min-w-0"
              >
                <span className="text-[9px] font-bold bg-[#F5F5F5] text-[#737373] px-2 py-0.5 uppercase tracking-widest flex-shrink-0">
                  #{t.sortOrder}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="text-sm font-bold text-[#0A0A0A] truncate">{t.name}</p>
                    {dirty && <span className="text-[9px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 flex-shrink-0">Unsaved</span>}
                  </div>
                  <p className="text-[11px] text-[#737373] truncate">
                    {SEGMENT_LABELS[t.segment as keyof typeof SEGMENT_LABELS] ?? t.segment} · {t.subject}
                  </p>
                </div>
                <svg
                  width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2"
                  className={`flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                >
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </button>
              <button
                onClick={() => handleDelete(t)}
                disabled={deletingId === t.id}
                className="text-[10px] font-bold uppercase tracking-widest text-red-400 hover:text-red-600 transition-colors disabled:opacity-40 flex-shrink-0 px-2 py-1"
              >
                {deletingId === t.id ? '…' : 'Delete'}
              </button>
            </div>

            {/* Expanded editor */}
            {open && (
              <div className="px-5 pb-5 border-t border-[#E5E5E5] space-y-4 pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Template Name</label>
                    <input
                      type="text"
                      value={edit.name}
                      onChange={(e) => setField(t.id, 'name', e.target.value)}
                      className="border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black transition-colors"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Default Segment</label>
                    <select
                      value={edit.segment}
                      onChange={(e) => setField(t.id, 'segment', e.target.value)}
                      className="border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                    >
                      {SEGMENT_KEYS.filter((k) => k !== 'individual').map((k) => (
                        <option key={k} value={k}>{SEGMENT_LABELS[k]}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Subject</label>
                  <input
                    type="text"
                    value={edit.subject}
                    onChange={(e) => setField(t.id, 'subject', e.target.value)}
                    className="border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black transition-colors"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                    Body
                    <span className="ml-2 font-normal normal-case tracking-normal text-[11px] text-[#737373]">
                      — {'{{first_name}} {{store_name}} {{store_url}} {{store_slug}} {{dashboard_url}} {{products_status}} {{payment_status}} {{delivery_status}} {{url_status}}'}
                    </span>
                  </label>
                  <textarea
                    value={edit.body}
                    onChange={(e) => setField(t.id, 'body', e.target.value)}
                    rows={16}
                    className="border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black transition-colors resize-y font-mono"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <Button onClick={() => handleSave(t)} loading={savingId === t.id} disabled={!dirty}>
                    Save Changes
                  </Button>
                  {dirty && (
                    <button
                      onClick={() => discard(t.id)}
                      className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors"
                    >
                      Discard
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
