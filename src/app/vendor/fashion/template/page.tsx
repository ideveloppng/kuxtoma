'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, getMeasurementTemplate, saveMeasurementTemplate } from '../../../../lib/firestore';
import type { MeasurementField, FabricOption } from '../../../../lib/types';
import Button from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import toast from 'react-hot-toast';

function genId() { return Math.random().toString(36).slice(2, 9); }

export default function FashionTemplatePage() {
  const { user } = useAuth();
  const [storeId, setStoreId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fields, setFields] = useState<MeasurementField[]>([]);
  const [fabrics, setFabrics] = useState<FabricOption[]>([]);
  const [depositPercent, setDepositPercent] = useState(50);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then(async (s) => {
      if (!s) { setLoading(false); return; }
      setStoreId(s.id);
      const t = await getMeasurementTemplate(s.id);
      if (t) {
        setFields(t.fields);
        setFabrics(t.fabrics);
        setDepositPercent(t.depositPercent);
      } else {
        // Seed with common defaults
        setFields([
          { id: genId(), label: 'Bust', unit: 'inches', hint: 'Measure at fullest part', required: true },
          { id: genId(), label: 'Waist', unit: 'inches', hint: 'Measure at narrowest part', required: true },
          { id: genId(), label: 'Hips', unit: 'inches', hint: 'Measure at fullest part below waist', required: true },
          { id: genId(), label: 'Height', unit: 'inches', required: true },
          { id: genId(), label: 'Shoulder Width', unit: 'inches', required: false },
          { id: genId(), label: 'Sleeve Length', unit: 'inches', required: false },
        ]);
      }
      setLoading(false);
    });
  }, [user]);

  function addField() {
    setFields((p) => [...p, { id: genId(), label: '', unit: 'inches', hint: '', required: true }]);
  }

  function removeField(id: string) {
    setFields((p) => p.filter((f) => f.id !== id));
  }

  function updateField(id: string, patch: Partial<MeasurementField>) {
    setFields((p) => p.map((f) => f.id === id ? { ...f, ...patch } : f));
  }

  function addFabric() {
    setFabrics((p) => [...p, { id: genId(), name: '', priceExtra: 0 }]);
  }

  function removeFabric(id: string) {
    setFabrics((p) => p.filter((f) => f.id !== id));
  }

  function updateFabric(id: string, patch: Partial<FabricOption>) {
    setFabrics((p) => p.map((f) => f.id === id ? { ...f, ...patch } : f));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (fields.some((f) => !f.label.trim())) { toast.error('All measurement fields need a label.'); return; }
    if (fabrics.some((f) => !f.name.trim())) { toast.error('All fabric options need a name.'); return; }
    setSaving(true);
    try {
      await saveMeasurementTemplate(storeId, { fields, fabrics, depositPercent });
      toast.success('Template saved');
    } catch {
      toast.error('Failed to save.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Fashion</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Fabrics & Measurements</h2>
      </div>

      <form onSubmit={handleSave} className="space-y-6">

        {/* Measurement Fields */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Measurement Fields</p>
            <p className="text-xs text-[#737373] mt-0.5">These fields appear in the order form for customers to fill in their measurements.</p>
          </div>
          <div className="px-6 py-5 space-y-3">
            {fields.map((field, i) => (
              <div key={field.id} className="border border-[#E5E5E5] px-4 py-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-[#737373] uppercase tracking-widest">Field {i + 1}</span>
                  <button type="button" onClick={() => removeField(field.id)} className="text-red-500 hover:text-red-600 text-xs">Remove</button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Label" required value={field.label} onChange={(e) => updateField(field.id, { label: e.target.value })} />
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Unit</label>
                    <select
                      value={field.unit}
                      onChange={(e) => updateField(field.id, { unit: e.target.value as 'inches' | 'cm' })}
                      className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] text-[#0A0A0A] focus:outline-none focus:border-black"
                    >
                      <option value="inches">Inches</option>
                      <option value="cm">Centimetres</option>
                    </select>
                  </div>
                </div>
                <Input label="Hint / Instruction (optional)" value={field.hint ?? ''} onChange={(e) => updateField(field.id, { hint: e.target.value })} />
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={field.required} onChange={(e) => updateField(field.id, { required: e.target.checked })} className="w-3.5 h-3.5" />
                  <span className="text-xs text-[#737373]">Required</span>
                </label>
              </div>
            ))}
            <button type="button" onClick={addField} className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] border border-dashed border-[#E5E5E5] w-full py-3 transition-colors">
              + Add Measurement Field
            </button>
          </div>
        </div>

        {/* Fabric Options */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Fabric Options</p>
            <p className="text-xs text-[#737373] mt-0.5">Fabrics customers can choose when placing a custom order. Set a price surcharge if the fabric costs extra.</p>
          </div>
          <div className="px-6 py-5 space-y-3">
            {fabrics.map((fabric) => (
              <div key={fabric.id} className="flex items-end gap-3">
                <div className="flex-1">
                  <Input label="Fabric Name" required value={fabric.name} onChange={(e) => updateFabric(fabric.id, { name: e.target.value })} />
                </div>
                <div className="w-32">
                  <Input label="Extra Price (₦)" type="number" value={String(fabric.priceExtra)} onChange={(e) => updateFabric(fabric.id, { priceExtra: Number(e.target.value) })} />
                </div>
                <button type="button" onClick={() => removeFabric(fabric.id)} className="mb-0.5 text-red-500 hover:text-red-600 text-xs pb-3">Remove</button>
              </div>
            ))}
            <button type="button" onClick={addFabric} className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] border border-dashed border-[#E5E5E5] w-full py-3 transition-colors">
              + Add Fabric Option
            </button>
          </div>
        </div>

        {/* Deposit */}
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-6 py-4 border-b border-[#E5E5E5]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Deposit Policy</p>
          </div>
          <div className="px-6 py-5">
            <div className="flex items-center gap-4">
              <div className="w-40">
                <Input
                  label="Deposit % (0 = none)"
                  type="number"
                  value={String(depositPercent)}
                  onChange={(e) => setDepositPercent(Math.min(100, Math.max(0, Number(e.target.value))))}
                />
              </div>
              <p className="text-xs text-[#737373] mt-5">
                {depositPercent === 0
                  ? 'No deposit required — customers pay in full on delivery.'
                  : `Customers pay ${depositPercent}% upfront when placing the order, and the remaining ${100 - depositPercent}% before delivery.`}
              </p>
            </div>
          </div>
        </div>

        <Button type="submit" loading={saving}>Save Template</Button>
      </form>
    </div>
  );
}
