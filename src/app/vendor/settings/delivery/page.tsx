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
      toast.error(`Zone "${invalid.name}" has no state selected, pick at least one state.`);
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

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  return (
    <div className="space-y-6 w-full max-w-4xl">
      <div>
        <p className="field-label mb-1">Settings</p>
        <h2 className="text-2xl font-medium tracking-tight text-ink">Delivery</h2>
      </div>
      <SettingsNav />

      <form onSubmit={saveDeliverySettings} className="rounded-ui border border-hairline bg-page">
        <div className="border-b border-hairline px-6 py-5">
          <p className="field-label text-ink">Delivery Fees</p>
          <p className="mt-1 text-[0.8125rem] text-muted">
            Set state-level zones or narrow down to specific areas/LGAs within a state.
            Area zones take priority over state zones at checkout.
          </p>
        </div>

        <div className="px-6 py-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Default Delivery Fee (₦)"
              type="number" min="0" step="1"
              placeholder="e.g. 3000, for states not in any zone"
              hint="Leave blank to show 'Contact vendor' for unlisted states."
              value={defaultDeliveryFee}
              onChange={(e) => setDefaultDeliveryFee(e.target.value)}
            />
            <Input
              label="Free Delivery Above (₦), optional"
              type="number" min="0" step="1"
              placeholder="e.g. 50000"
              hint="Orders above this amount get free delivery."
              value={freeDeliveryAbove}
              onChange={(e) => setFreeDeliveryAbove(e.target.value)}
            />
          </div>

          {deliveryZones.length > 0 && (
            <div className="space-y-3">
              <p className="field-label">
                Current Zones ({deliveryZones.length})
              </p>
              {deliveryZones.map((zone) => (
                <div key={zone.id} className="flex items-start justify-between gap-4 rounded-ui border border-hairline px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex items-center gap-3">
                      <p className="text-sm font-medium text-ink">{zone.name}</p>
                      <span className="rounded-full bg-soft px-2.5 py-0.5 text-[0.6875rem] font-medium text-muted">
                        {formatCurrency(zone.fee)}
                      </span>
                      {(zone.areas ?? []).length > 0 && (
                        <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-[0.6875rem] font-medium text-accent-strong">
                          Area Zone
                        </span>
                      )}
                    </div>
                    <p className="text-[0.8125rem] leading-relaxed text-muted">
                      States: {zone.states.join(', ')}
                    </p>
                    {(zone.areas ?? []).length > 0 && (
                      <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-accent-strong">
                        Areas: {zone.areas!.join(', ')}
                      </p>
                    )}
                  </div>
                  <button type="button" onClick={() => removeZone(zone.id)}
                    className="mt-0.5 flex-shrink-0 text-muted transition-colors hover:text-danger-strong">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-4 rounded-ui border border-hairline bg-soft px-4 py-4">
            <p className="field-label text-ink">Add Zone</p>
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
              <label className="field-label text-ink block mb-2">
                States in this Zone
                {newZoneStates.length > 0 && (
                  <span className="ml-2 text-muted font-normal normal-case tracking-normal">
                    ({newZoneStates.length} selected)
                  </span>
                )}
              </label>
              <div className="max-h-40 overflow-y-auto rounded-ui border border-hairline bg-page p-3">
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {NIGERIAN_STATES.map((state) => {
                    const taken = allAssignedStates.includes(state);
                    const selected = newZoneStates.includes(state);
                    return (
                      <label key={state}
                        className={`flex items-center gap-2 cursor-pointer py-1 px-2 transition-colors ${
                          taken ? 'opacity-30 cursor-not-allowed' : 'hover:bg-soft'
                        }`}>
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={taken}
                          onChange={() => !taken && toggleState(state)}
                          className="accent-ink flex-shrink-0"
                        />
                        <span className="text-[11px] text-ink">{state}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              {newZoneStates.length > 0 && (
                <p className="mt-1.5 text-[0.75rem] text-muted">{newZoneStates.join(', ')}</p>
              )}
            </div>

            {/* Areas (intra-state) */}
            <div>
              <label className="field-label text-ink block mb-1">
                Specific Areas / LGAs <span className="font-normal normal-case tracking-normal text-muted">(optional)</span>
              </label>
              <p className="mb-2 rounded-ui border border-warning/30 bg-warning/10 px-3 py-2 text-[0.75rem] leading-relaxed text-warning-strong">
                <strong>Important:</strong> You must also select the state(s) above that contain these areas.
                Example: to cover Wuse in FCT, select <strong>FCT</strong> in States above, then add &ldquo;Wuse&rdquo; here.
                Area zones take priority over state zones at checkout.
              </p>
              {newZoneAreas.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {newZoneAreas.map((area) => (
                    <span key={area} className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-0.5 text-[0.75rem] font-medium text-accent-strong">
                      {area}
                      <button type="button" onClick={() => setNewZoneAreas((p) => p.filter((a) => a !== area))}
                        className="leading-none text-accent hover:text-accent-strong">×</button>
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
                  className="flex-1 rounded-ui border border-hairline bg-page px-3 py-2 text-sm focus:border-ink focus:outline-none"
                />
                <button type="button" onClick={addAreaTag}
                  className="rounded-full border border-hairline px-4 py-2 text-[0.8125rem] font-medium text-ink transition-colors hover:border-ink">
                  Add
                </button>
              </div>
            </div>

            <button type="button" onClick={addZone}
              className="rounded-full border border-ink px-5 py-2 text-[0.8125rem] font-medium text-ink transition-colors hover:border-accent hover:bg-accent hover:text-white">
              Add Zone
            </button>
          </div>
        </div>

        <div className="border-t border-hairline px-6 py-5">
          <Button type="submit" loading={savingDelivery}>Save Delivery Settings</Button>
        </div>
      </form>
    </div>
  );
}
