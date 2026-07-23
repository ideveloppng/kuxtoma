'use client';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { getStoreByVendorId, updateStore, formatCurrency } from '../../../../lib/firestore';
import type { Store, DeliveryZone } from '../../../../lib/types';
import { Input } from '../../../../components/Input';
import Button from '../../../../components/Button';
import toast from 'react-hot-toast';
import SettingsNav from '../_components/SettingsNav';

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue',
  'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT',
  'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi',
  'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo',
  'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];

export default function SettingsDeliveryPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([]);
  const [defaultDeliveryFee, setDefaultDeliveryFee] = useState('');
  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState('');

  // New-zone form state
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneFee, setNewZoneFee] = useState('');
  const [newZoneStates, setNewZoneStates] = useState<string[]>([]);
  const [newZoneAreas, setNewZoneAreas] = useState<string[]>([]);
  const [areaInput, setAreaInput] = useState('');
  const areaRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) {
        setDeliveryZones(s.deliveryZones ?? []);
        setDefaultDeliveryFee(s.defaultDeliveryFee !== undefined ? String(s.defaultDeliveryFee) : '');
        setFreeDeliveryAbove(s.freeDeliveryAbove !== undefined ? String(s.freeDeliveryAbove) : '');
      }
      setLoading(false);
    });
  }, [user]);

  async function saveDeliverySettings(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    const invalid = deliveryZones.find((z) => z.states.length === 0);
    if (invalid) {
      toast.error(`Zone "${invalid.name}" has no state selected — pick at least one state.`);
      return;
    }
    setSavingDelivery(true);
    try {
      const updates: Partial<Store> = {
        deliveryZones,
        ...(defaultDeliveryFee !== '' ? { defaultDeliveryFee: parseFloat(defaultDeliveryFee) } : {}),
        ...(freeDeliveryAbove !== '' ? { freeDeliveryAbove: parseFloat(freeDeliveryAbove) } : {}),
      };
      await updateStore(store.id, updates);
      setStore((prev) => prev ? { ...prev, ...updates } : null);
      toast.success('Delivery settings saved');
    } catch {
      toast.error('Failed to save delivery settings');
    } finally {
      setSavingDelivery(false);
    }
  }

  function addAreaTag() {
    const tag = areaInput.trim();
    if (!tag || newZoneAreas.includes(tag)) { setAreaInput(''); return; }
    setNewZoneAreas((prev) => [...prev, tag]);
    setAreaInput('');
  }

  function addZone() {
    const name = newZoneName.trim();
    const fee  = parseFloat(newZoneFee);
    if (!name || isNaN(fee) || newZoneStates.length === 0) {
      toast.error('Enter a zone name, fee, and at least one state');
      return;
    }
    const zone: DeliveryZone = {
      id: Date.now().toString(),
      name,
      states: newZoneStates,
      fee,
      ...(newZoneAreas.length > 0 ? { areas: newZoneAreas } : {}),
    };
    setDeliveryZones((prev) => [...prev, zone]);
    setNewZoneName('');
    setNewZoneFee('');
    setNewZoneStates([]);
    setNewZoneAreas([]);
    setAreaInput('');
  }

  function removeZone(id: string) {
    setDeliveryZones((prev) => prev.filter((z) => z.id !== id));
  }

  function toggleState(state: string) {
    setNewZoneStates((prev) =>
      prev.includes(state) ? prev.filter((s) => s !== state) : [...prev, state]
    );
  }

  const allAssignedStates = deliveryZones
    .filter((z) => !z.areas || z.areas.length === 0)
    .flatMap((z) => z.states);

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Settings</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Delivery</h2>
      </div>
      <SettingsNav />

      <form onSubmit={saveDeliverySettings} className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Delivery Fees</p>
          <p className="text-[11px] text-[#737373] mt-1">
            Set state-level zones or narrow down to specific areas/LGAs within a state.
            Area zones take priority over state zones at checkout.
          </p>
        </div>

        <div className="px-6 py-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Default Delivery Fee (₦)"
              type="number" min="0" step="1"
              placeholder="e.g. 3000 — for states not in any zone"
              hint="Leave blank to show 'Contact vendor' for unlisted states."
              value={defaultDeliveryFee}
              onChange={(e) => setDefaultDeliveryFee(e.target.value)}
            />
            <Input
              label="Free Delivery Above (₦) — optional"
              type="number" min="0" step="1"
              placeholder="e.g. 50000"
              hint="Orders above this amount get free delivery."
              value={freeDeliveryAbove}
              onChange={(e) => setFreeDeliveryAbove(e.target.value)}
            />
          </div>

          {deliveryZones.length > 0 && (
            <div className="space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373]">
                Current Zones ({deliveryZones.length})
              </p>
              {deliveryZones.map((zone) => (
                <div key={zone.id} className="border border-[#E5E5E5] px-4 py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3 mb-1.5">
                      <p className="text-sm font-bold text-[#0A0A0A]">{zone.name}</p>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#737373] bg-[#F5F5F5] px-2 py-0.5">
                        {formatCurrency(zone.fee)}
                      </span>
                      {(zone.areas ?? []).length > 0 && (
                        <span className="text-[10px] font-bold uppercase tracking-widest text-purple-700 bg-purple-50 px-2 py-0.5">
                          Area Zone
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#737373] leading-relaxed">
                      States: {zone.states.join(', ')}
                    </p>
                    {(zone.areas ?? []).length > 0 && (
                      <p className="text-[11px] text-purple-600 leading-relaxed mt-0.5">
                        Areas: {zone.areas!.join(', ')}
                      </p>
                    )}
                  </div>
                  <button type="button" onClick={() => removeZone(zone.id)}
                    className="text-[#737373] hover:text-red-600 transition-colors flex-shrink-0 mt-0.5">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="border border-[#E5E5E5] px-4 py-4 space-y-4 bg-[#F9F9F9]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Add Zone</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Zone Name"
                placeholder="e.g. Lagos, South West, Wuse Abuja"
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
              />
              <Input
                label="Delivery Fee (₦)"
                type="number" min="0" step="1"
                placeholder="e.g. 1500"
                value={newZoneFee}
                onChange={(e) => setNewZoneFee(e.target.value)}
              />
            </div>

            {/* States */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] block mb-2">
                States in this Zone
                {newZoneStates.length > 0 && (
                  <span className="ml-2 text-[#737373] font-normal normal-case tracking-normal">
                    ({newZoneStates.length} selected)
                  </span>
                )}
              </label>
              <div className="border border-[#E5E5E5] bg-white p-3 max-h-40 overflow-y-auto">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {NIGERIAN_STATES.map((state) => {
                    const taken = allAssignedStates.includes(state);
                    const selected = newZoneStates.includes(state);
                    return (
                      <label key={state}
                        className={`flex items-center gap-2 cursor-pointer py-1 px-2 transition-colors ${
                          taken ? 'opacity-30 cursor-not-allowed' : 'hover:bg-[#F5F5F5]'
                        }`}>
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={taken}
                          onChange={() => !taken && toggleState(state)}
                          className="accent-black flex-shrink-0"
                        />
                        <span className="text-[11px] text-[#0A0A0A]">{state}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              {newZoneStates.length > 0 && (
                <p className="text-[10px] text-[#737373] mt-1.5">{newZoneStates.join(', ')}</p>
              )}
            </div>

            {/* Areas (intra-state) */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] block mb-1">
                Specific Areas / LGAs <span className="font-normal normal-case tracking-normal text-[#737373]">— optional</span>
              </label>
              <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-100 px-3 py-2 mb-2 leading-relaxed">
                <strong>Important:</strong> You must also select the state(s) above that contain these areas.
                Example: to cover Wuse in FCT → select <strong>FCT</strong> in States above, then add &ldquo;Wuse&rdquo; here.
                Area zones take priority over state zones at checkout.
              </p>
              {newZoneAreas.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {newZoneAreas.map((area) => (
                    <span key={area} className="inline-flex items-center gap-1 bg-purple-100 text-purple-700 text-[11px] font-bold px-2 py-0.5">
                      {area}
                      <button type="button" onClick={() => setNewZoneAreas((p) => p.filter((a) => a !== area))}
                        className="text-purple-400 hover:text-purple-700 leading-none">×</button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  ref={areaRef}
                  type="text"
                  value={areaInput}
                  onChange={(e) => setAreaInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addAreaTag(); } }}
                  placeholder="Type area name, press Enter"
                  className="flex-1 border border-[#E5E5E5] px-3 py-2 text-sm bg-white focus:outline-none focus:border-black"
                />
                <button type="button" onClick={addAreaTag}
                  className="border border-[#E5E5E5] px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] hover:border-black transition-colors">
                  Add
                </button>
              </div>
            </div>

            <button type="button" onClick={addZone}
              className="border border-[#0A0A0A] text-[#0A0A0A] px-5 py-2 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-accent hover:border-accent hover:text-white transition-colors">
              + Add Zone
            </button>
          </div>
        </div>

        <div className="px-6 py-5 border-t border-[#E5E5E5]">
          <Button type="submit" loading={savingDelivery}>Save Delivery Settings</Button>
        </div>
      </form>
    </div>
  );
}
