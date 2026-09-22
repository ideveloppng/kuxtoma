'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import {
  getStoreByVendorId,
  getFashionMeasurementTemplates,
  createFashionMeasurementTemplate,
  updateFashionMeasurementTemplate,
  deleteFashionMeasurementTemplate,
} from '../../../../lib/firestore';
import type { FashionMeasurementTemplate, MeasurementField, FabricOption } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import toast from 'react-hot-toast';
import { useConfirm } from '../../../../components/ConfirmProvider';

function genId() { return Math.random().toString(36).slice(2, 9); }

type Draft = {
  name: string;
  fields: MeasurementField[];
  fabrics: FabricOption[];
  depositPercent: number;
};

const EMPTY_DRAFT: Draft = {
  name: '',
  fields: [
    { id: genId(), label: 'Bust / Chest', unit: 'inches', hint: 'Measure around the fullest part', required: true },
    { id: genId(), label: 'Waist', unit: 'inches', hint: 'Measure at narrowest point', required: true },
    { id: genId(), label: 'Hips', unit: 'inches', hint: 'Measure around the fullest part below waist', required: true },
    { id: genId(), label: 'Height', unit: 'inches', required: true },
  ],
  fabrics: [],
  depositPercent: 50,
};

export default function FashionTemplatePage() {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const [storeId, setStoreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<FashionMeasurementTemplate[]>([]);
  const [editing, setEditing] = useState<FashionMeasurementTemplate | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState('');

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      setTemplates(await getFashionMeasurementTemplates(s.id));
      setLoading(false);
    });
  }, [user]);

  function openNew() {
    setEditing(null);
    setDraft({ ...EMPTY_DRAFT, fields: EMPTY_DRAFT.fields.map((f) => ({ ...f, id: genId() })) });
    setShowForm(true);
  }

  function openEdit(t: FashionMeasurementTemplate) {
    setEditing(t);
    setDraft({ name: t.name, fields: t.fields, fabrics: t.fabrics, depositPercent: t.depositPercent });
    setShowForm(true);
  }

  function addField() {
    setDraft((p) => ({ ...p, fields: [...p.fields, { id: genId(), label: '', unit: 'inches', hint: '', required: true }] }));
  }

  function removeField(id: string) {
    setDraft((p) => ({ ...p, fields: p.fields.filter((f) => f.id !== id) }));
  }

  function updateField(id: string, patch: Partial<MeasurementField>) {
    setDraft((p) => ({ ...p, fields: p.fields.map((f) => f.id === id ? { ...f, ...patch } : f) }));
  }

  function addFabric() {
    setDraft((p) => ({ ...p, fabrics: [...p.fabrics, { id: genId(), name: '', priceExtra: 0 }] }));
  }

  function removeFabric(id: string) {
    setDraft((p) => ({ ...p, fabrics: p.fabrics.filter((f) => f.id !== id) }));
  }

  function updateFabric(id: string, patch: Partial<FabricOption>) {
    setDraft((p) => ({ ...p, fabrics: p.fabrics.map((f) => f.id === id ? { ...f, ...patch } : f) }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) { toast.error('Template name is required.'); return; }
    if (draft.fields.some((f) => !f.label.trim())) { toast.error('All measurement fields need a label.'); return; }
    if (draft.fabrics.some((f) => !f.name.trim())) { toast.error('All fabric options need a name.'); return; }
    setSaving(true);
    try {
      const data = { name: draft.name.trim(), fields: draft.fields, fabrics: draft.fabrics, depositPercent: draft.depositPercent };
      if (editing) {
        await updateFashionMeasurementTemplate(storeId, editing.id, data);
        setTemplates((prev) => prev.map((t) => t.id === editing.id ? { ...t, ...data } : t));
        toast.success('Template updated');
      } else {
        const id = await createFashionMeasurementTemplate(storeId, data);
        setTemplates((prev) => [...prev, { id, storeId, ...data } as FashionMeasurementTemplate]);
        toast.success('Template created');
      }
      setShowForm(false);
    } catch {
      toast.error('Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(t: FashionMeasurementTemplate) {
    const ok = await confirmDialog({ title: 'Delete Template', message: `Delete "${t.name}"? Styles using this template won't be affected.`, confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    setDeleting(t.id);
    try {
      await deleteFashionMeasurementTemplate(storeId, t.id);
      setTemplates((prev) => prev.filter((x) => x.id !== t.id));
      toast.success('Template deleted');
    } catch {
      toast.error('Failed to delete.');
    } finally {
      setDeleting('');
    }
  }

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div className="flex items-start justify-between">
        <div>
          <p className="field-label mb-1">Fashion</p>
          <h2 className="text-2xl font-medium tracking-tight text-ink">Measurement Templates</h2>
          <p className="mt-1 text-[0.8125rem] text-muted">Create named templates (e.g. &ldquo;Pant Trousers&rdquo;, &ldquo;Gown&rdquo;) and attach them to styles.</p>
        </div>
        <Button onClick={openNew}>+ New Template</Button>
      </div>

      {/* Template list */}
      {templates.length === 0 ? (
        <div className="rounded-ui border border-dashed border-hairline px-6 py-10 text-center">
          <p className="mb-1 text-sm font-medium text-ink">No templates yet</p>
          <p className="mb-4 text-xs text-muted">Create a template for each garment type you make (e.g. &ldquo;Dress&rdquo;, &ldquo;Suit&rdquo;, &ldquo;Shirt&rdquo;).</p>
          <Button onClick={openNew}>Create First Template</Button>
        </div>
      ) : (
        <div className="divide-y divide-hairline rounded-ui border border-hairline bg-page">
          {templates.map((t) => (
            <div key={t.id} className="flex items-center gap-4 px-6 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{t.name}</p>
                <p className="mt-0.5 text-[0.75rem] text-muted">
                  {t.fields.length} measurement field{t.fields.length !== 1 ? 's' : ''}
                  {t.fabrics.length > 0 ? ` · ${t.fabrics.length} fabric option${t.fabrics.length !== 1 ? 's' : ''}` : ''}
                  {t.depositPercent > 0 ? ` · ${t.depositPercent}% deposit` : ''}
                </p>
              </div>
              <button onClick={() => openEdit(t)} className="rounded-full border border-hairline px-3.5 py-1.5 text-[0.75rem] font-medium text-muted transition-colors hover:text-ink">
                Edit
              </button>
              <button
                onClick={() => handleDelete(t)}
                disabled={deleting === t.id}
                className="rounded-full border border-danger/30 px-3.5 py-1.5 text-[0.75rem] font-medium text-danger-strong transition-colors hover:opacity-80 disabled:opacity-40"
              >
                {deleting === t.id ? '…' : 'Delete'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit form */}
      {showForm && (
        <div className="rounded-ui border border-hairline bg-page">
          <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
            <p className="field-label text-ink">
              {editing ? `Editing: ${editing.name}` : 'New Template'}
            </p>
            <button onClick={() => setShowForm(false)} className="text-muted hover:text-ink">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          <form onSubmit={handleSave} className="px-6 py-5 space-y-6">

            {/* Template name */}
            <Input
              label="Template Name"
              required
              value={draft.name}
              onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Pant Trousers, Gown, Shirt"
            />

            {/* Measurement Fields */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="field-label text-ink">Measurement Fields</p>
                  <p className="mt-0.5 text-[0.75rem] text-muted">Fields customers fill in when placing a custom order for this style.</p>
                </div>
              </div>
              <div className="space-y-3">
                {draft.fields.map((field, i) => (
                  <div key={field.id} className="space-y-3 rounded-ui border border-hairline px-4 py-3">
                    <div className="flex items-center justify-between">
                      <span className="field-label">Field {i + 1}</span>
                      <button type="button" onClick={() => removeField(field.id)} className="text-xs text-danger-strong hover:opacity-80">Remove</button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Input label="Label" required value={field.label} onChange={(e) => updateField(field.id, { label: e.target.value })} placeholder="e.g. Waist" />
                      <div className="flex flex-col gap-1.5">
                        <label className="field-label text-ink">Unit</label>
                        <select value={field.unit} onChange={(e) => updateField(field.id, { unit: e.target.value as 'inches' | 'cm' })} className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm focus:border-ink focus:outline-none">
                          <option value="inches">Inches</option>
                          <option value="cm">Centimetres</option>
                        </select>
                      </div>
                    </div>
                    <Input label="Hint / Instruction (optional)" value={field.hint ?? ''} onChange={(e) => updateField(field.id, { hint: e.target.value })} />
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={field.required} onChange={(e) => updateField(field.id, { required: e.target.checked })} className="w-3.5 h-3.5" />
                      <span className="text-xs text-muted">Required</span>
                    </label>
                  </div>
                ))}
                <button type="button" onClick={addField} className="w-full rounded-ui border border-dashed border-hairline py-3 text-[0.8125rem] font-medium text-muted transition-colors hover:text-ink">
                  Add Measurement Field
                </button>
              </div>
            </div>

            {/* Fabric Options */}
            <div>
              <div className="mb-3">
                <p className="field-label text-ink">Fabric Options</p>
                <p className="mt-0.5 text-[0.75rem] text-muted">Fabrics customers can choose from. Leave empty if not applicable.</p>
              </div>
              <div className="space-y-3">
                {draft.fabrics.map((fabric) => (
                  <div key={fabric.id} className="flex items-end gap-3">
                    <div className="flex-1">
                      <Input label="Fabric Name" required value={fabric.name} onChange={(e) => updateFabric(fabric.id, { name: e.target.value })} />
                    </div>
                    <div className="w-32">
                      <Input label="Extra Price (₦)" type="number" value={String(fabric.priceExtra)} onChange={(e) => updateFabric(fabric.id, { priceExtra: Number(e.target.value) })} />
                    </div>
                    <button type="button" onClick={() => removeFabric(fabric.id)} className="mb-0.5 pb-3 text-xs text-danger-strong hover:opacity-80">Remove</button>
                  </div>
                ))}
                <button type="button" onClick={addFabric} className="w-full rounded-ui border border-dashed border-hairline py-3 text-[0.8125rem] font-medium text-muted transition-colors hover:text-ink">
                  Add Fabric Option
                </button>
              </div>
            </div>

            {/* Deposit */}
            <div className="flex items-center gap-4">
              <div className="w-44">
                <Input
                  label="Deposit % (0 = none)"
                  type="number"
                  value={String(draft.depositPercent)}
                  onChange={(e) => setDraft((p) => ({ ...p, depositPercent: Math.min(100, Math.max(0, Number(e.target.value))) }))}
                />
              </div>
              <p className="text-xs text-muted mt-5">
                {draft.depositPercent === 0
                  ? 'No deposit required.'
                  : `${draft.depositPercent}% upfront, ${100 - draft.depositPercent}% before delivery.`}
              </p>
            </div>

            <div className="flex items-center gap-3 border-t border-hairline pt-2">
              <Button type="submit" loading={saving}>{editing ? 'Save Changes' : 'Create Template'}</Button>
              <button type="button" onClick={() => setShowForm(false)} className="text-[0.8125rem] font-medium text-muted hover:text-ink">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
