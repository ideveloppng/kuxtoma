'use client';

import { useState } from 'react';
import { updateEmailTemplate, seedEmailTemplates } from '../../../../lib/firestore';
import { INITIAL_EMAIL_TEMPLATES } from '../../../../lib/initialEmailTemplates';
import { SEGMENT_LABELS } from '../../../../lib/emailSegments';
import type { EmailTemplate } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { auth } from '../../../../../config/firebase';
import toast from 'react-hot-toast';

interface Props {
  templates:    EmailTemplate[];
  onTemplatesSaved: (updated: EmailTemplate) => void;
  onSeeded:     (templates: EmailTemplate[]) => void;
}

export default function TemplatesTab({ templates, onTemplatesSaved, onSeeded }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [edits, setEdits]           = useState<Record<string, { subject: string; body: string }>>({});
  const [savingId, setSavingId]     = useState<string | null>(null);
  const [seeding, setSeeding]       = useState(false);

  function getEdit(t: EmailTemplate) {
    return edits[t.id] ?? { subject: t.subject, body: t.body };
  }

  function setEdit(id: string, field: 'subject' | 'body', value: string) {
    setEdits((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), [field]: value },
    }));
  }

  async function handleSave(t: EmailTemplate) {
    const edit = getEdit(t);
    if (!edit.subject.trim() || !edit.body.trim()) { toast.error('Subject and body cannot be empty'); return; }
    setSavingId(t.id);
    try {
      await updateEmailTemplate(t.id, { subject: edit.subject, body: edit.body });
      onTemplatesSaved({ ...t, subject: edit.subject, body: edit.body });
      toast.success('Template saved');
    } catch {
      toast.error('Failed to save template');
    } finally {
      setSavingId(null);
    }
  }

  async function handleSeed() {
    setSeeding(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res   = await fetch('/api/admin/email-templates', {
        method: 'POST',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`${data.count} templates initialised`);
      // Reload templates
      const { getEmailTemplates } = await import('../../../../lib/firestore');
      onSeeded(await getEmailTemplates());
    } catch {
      toast.error('Failed to initialise templates');
    } finally {
      setSeeding(false);
    }
  }

  if (templates.length === 0) {
    return (
      <div className="border border-[#E5E5E5] bg-white px-6 py-10 text-center space-y-4">
        <p className="text-sm font-bold text-[#0A0A0A]">No templates in the database yet.</p>
        <p className="text-sm text-[#737373] max-w-md mx-auto">
          Click below to seed all 10 default templates into Firestore. You can edit them after.
        </p>
        <Button onClick={handleSeed} loading={seeding}>Initialise Templates</Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
        Click a template to expand and edit. Changes are saved to Firestore immediately.
      </p>

      {templates.map((t) => {
        const open = expandedId === t.id;
        const edit = getEdit(t);
        const dirty = edit.subject !== t.subject || edit.body !== t.body;

        return (
          <div key={t.id} className="border border-[#E5E5E5] bg-white">
            <button
              onClick={() => setExpandedId(open ? null : t.id)}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAFAFA] transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3 mb-0.5">
                  <span className="text-[9px] font-bold bg-[#F5F5F5] text-[#737373] px-2 py-0.5 uppercase tracking-widest flex-shrink-0">
                    #{t.sortOrder}
                  </span>
                  <p className="text-sm font-bold text-[#0A0A0A] truncate">{t.name}</p>
                  {dirty && <span className="text-[9px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 flex-shrink-0">Unsaved</span>}
                </div>
                <p className="text-[11px] text-[#737373] truncate">
                  Segment: {SEGMENT_LABELS[t.segment as keyof typeof SEGMENT_LABELS] ?? t.segment}
                </p>
              </div>
              <svg
                width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2"
                className={`flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
              >
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>

            {open && (
              <div className="px-5 pb-5 border-t border-[#E5E5E5] space-y-4 pt-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Subject</label>
                  <input
                    type="text"
                    value={edit.subject}
                    onChange={(e) => setEdit(t.id, 'subject', e.target.value)}
                    className="w-full border border-[#E5E5E5] px-4 py-2.5 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                    Body
                    <span className="ml-2 font-normal normal-case tracking-normal text-[#737373]">
                      — merge tags: {'{{first_name}} {{store_name}} {{store_url}} {{store_slug}} {{dashboard_url}} {{products_status}} {{payment_status}} {{delivery_status}} {{url_status}}'}
                    </span>
                  </label>
                  <textarea
                    value={edit.body}
                    onChange={(e) => setEdit(t.id, 'body', e.target.value)}
                    rows={16}
                    className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black transition-colors resize-y font-mono"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <Button onClick={() => handleSave(t)} loading={savingId === t.id} disabled={!dirty}>
                    Save Changes
                  </Button>
                  {dirty && (
                    <button
                      onClick={() => setEdits((prev) => { const n = { ...prev }; delete n[t.id]; return n; })}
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

      {/* Re-seed prompt (only shows if template count is below expected) */}
      {templates.length < INITIAL_EMAIL_TEMPLATES.length && (
        <div className="border border-amber-200 bg-amber-50 px-5 py-4 flex items-center justify-between gap-4">
          <p className="text-sm text-amber-700">
            {INITIAL_EMAIL_TEMPLATES.length - templates.length} default template(s) are missing from the database.
          </p>
          <Button onClick={handleSeed} loading={seeding}>Re-seed Missing</Button>
        </div>
      )}
    </div>
  );
}
