'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId, updateStore } from '../../../lib/firestore';
import type { Store, RestaurantSettings, DayKey } from '../../../lib/types';
import { DAY_KEYS, DAY_LABELS, resolveRestaurantSettings, getOpenStatus } from '../../../lib/restaurant';
import { Input } from '../../../components/Input';
import Button from '../../../components/Button';
import toast from 'react-hot-toast';

function Toggle({ checked, onChange, label, hint, disabled }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean;
}) {
  return (
    <label className={`flex items-start gap-3 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input
        type="checkbox" checked={checked} disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 mt-0.5 accent-black"
      />
      <span>
        <span className="block text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{label}</span>
        {hint && <span className="block text-[11px] text-[#737373] mt-0.5">{hint}</span>}
      </span>
    </label>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-[#E5E5E5] bg-white">
      <div className="px-6 py-4 border-b border-[#E5E5E5]">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{title}</p>
      </div>
      <div className="px-6 py-5 space-y-4">{children}</div>
    </div>
  );
}

const timeCls = 'border border-[#E5E5E5] px-3 py-2 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black disabled:opacity-40';

export default function RestaurantSettingsPage() {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [settings, setSettings] = useState<RestaurantSettings>(resolveRestaurantSettings());
  const [minOrder, setMinOrder] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    getStoreByVendorId(user.uid).then((s) => {
      setStore(s);
      if (s) {
        const r = resolveRestaurantSettings(s.restaurant);
        setSettings(r);
        setMinOrder(r.minOrderAmount ? String(r.minOrderAmount) : '');
      }
      setLoading(false);
    });
  }, [user]);

  function patch(p: Partial<RestaurantSettings>) { setSettings((prev) => ({ ...prev, ...p })); }
  function patchDay(k: DayKey, p: Partial<RestaurantSettings['hours'][DayKey]>) {
    setSettings((prev) => ({ ...prev, hours: { ...prev.hours, [k]: { ...prev.hours[k], ...p } } }));
  }
  function patchSched(p: Partial<RestaurantSettings['scheduling']>) {
    setSettings((prev) => ({ ...prev, scheduling: { ...prev.scheduling, ...p } }));
  }
  function copyMondayToAll() {
    setSettings((prev) => {
      const mon = prev.hours.mon;
      const hours = { ...prev.hours };
      DAY_KEYS.forEach((k) => { hours[k] = { ...mon }; });
      return { ...prev, hours };
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!store || saving) return;
    if (!settings.deliveryEnabled && !settings.pickupEnabled) {
      toast.error('Enable at least one of delivery or pickup.');
      return;
    }
    if (!DAY_KEYS.some((k) => settings.hours[k].isOpen)) {
      toast.error('Open at least one day of the week.');
      return;
    }
    const bad = DAY_KEYS.find((k) => settings.hours[k].isOpen && (!settings.hours[k].open || !settings.hours[k].close));
    if (bad) { toast.error(`Set opening and closing times for ${DAY_LABELS[bad]}.`); return; }

    setSaving(true);
    try {
      const min = minOrder.trim() ? Math.max(0, parseFloat(minOrder) || 0) : 0;
      // Firestore rejects nested `undefined`, so drop the key entirely when unset (the map is replaced on write).
      const { minOrderAmount: _omit, ...rest } = settings;
      void _omit;
      const next: RestaurantSettings = {
        ...rest,
        ...(min > 0 ? { minOrderAmount: min } : {}),
        prepTimeMins: Math.max(0, settings.prepTimeMins || 0),
        deliveryTimeMins: Math.max(0, settings.deliveryTimeMins || 0),
        scheduling: {
          ...settings.scheduling,
          minLeadMins: Math.max(0, settings.scheduling.minLeadMins || 0),
          maxDaysAhead: Math.min(30, Math.max(1, settings.scheduling.maxDaysAhead || 1)),
          slotIntervalMins: Math.max(5, settings.scheduling.slotIntervalMins || 30),
        },
      };
      await updateStore(store.id, { restaurant: next });
      setSettings(next);
      setStore((prev) => (prev ? { ...prev, restaurant: next } : prev));
      toast.success('Restaurant settings saved');
    } catch (err) {
      console.error('[vendor/restaurant] save', err);
      toast.error('Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-sm text-[#737373]">Loading...</div>;

  if (store && store.storeType !== 'restaurant') {
    return (
      <div className="max-w-2xl border border-[#E5E5E5] bg-white px-6 py-5 space-y-3">
        <p className="text-sm text-[#0A0A0A]">This page is only for Restaurant stores.</p>
        <Link href="/vendor/settings/profile" className="text-[10px] font-bold uppercase tracking-widest hover:underline">
          Change business type →
        </Link>
      </div>
    );
  }

  const status = getOpenStatus(settings);
  const statusColor = status.state === 'open' ? 'bg-green-500' : status.state === 'paused' ? 'bg-amber-500' : 'bg-red-500';

  return (
    <form onSubmit={handleSave} className="space-y-6 w-full max-w-2xl">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Restaurant</p>
        <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">Hours &amp; Ordering</h2>
        <p className="flex items-center gap-2 mt-2 text-xs text-[#737373]">
          <span className={`w-2 h-2 rounded-full ${statusColor}`} /> Right now: {status.label}
        </p>
      </div>

      <Card title="Accepting Orders">
        <Toggle
          checked={settings.acceptingOrders}
          onChange={(v) => patch({ acceptingOrders: v })}
          label="Accept orders"
          hint="Turn off to pause everything immediately (kitchen overloaded, closing early). Customers can't order or schedule while paused."
        />
      </Card>

      <Card title="Opening Hours">
        <div className="divide-y divide-[#F0F0F0]">
          {DAY_KEYS.map((k) => {
            const d = settings.hours[k];
            return (
              <div key={k} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                <div className="w-28">
                  <Toggle checked={d.isOpen} onChange={(v) => patchDay(k, { isOpen: v })} label={DAY_LABELS[k]} />
                </div>
                {d.isOpen ? (
                  <div className="flex items-center gap-2">
                    <input type="time" value={d.open} onChange={(e) => patchDay(k, { open: e.target.value })} className={timeCls} />
                    <span className="text-xs text-[#737373]">to</span>
                    <input type="time" value={d.close} onChange={(e) => patchDay(k, { close: e.target.value })} className={timeCls} />
                    {d.close && d.open && d.close <= d.open && (
                      <span className="text-[10px] text-[#737373]">closes next day</span>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-[#AAAAAA]">Closed</span>
                )}
              </div>
            );
          })}
        </div>
        <button
          type="button" onClick={copyMondayToAll}
          className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A]"
        >
          Copy Monday to all days
        </button>
        <p className="text-[11px] text-[#AAAAAA]">Times are in {settings.timezone.replace('_', ' ')} time.</p>
      </Card>

      <Card title="Pickup & Delivery">
        <Toggle checked={settings.deliveryEnabled} onChange={(v) => patch({ deliveryEnabled: v })} label="Delivery" />
        <Toggle checked={settings.pickupEnabled} onChange={(v) => patch({ pickupEnabled: v })} label="Pickup" hint="Customers collect from your address on your store profile." />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <Input label="Minimum order (₦)" type="number" min="0" placeholder="0" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
          <Input label="Prep time (mins)" type="number" min="0" value={String(settings.prepTimeMins)} onChange={(e) => patch({ prepTimeMins: parseInt(e.target.value, 10) || 0 })} />
          <Input label="Delivery time (mins)" type="number" min="0" value={String(settings.deliveryTimeMins)} onChange={(e) => patch({ deliveryTimeMins: parseInt(e.target.value, 10) || 0 })} />
        </div>
        <p className="text-[11px] text-[#737373]">
          Delivery fees are set in <Link href="/vendor/settings/delivery" className="underline">Delivery Zones</Link>. Pickup orders are always free.
        </p>
      </Card>

      <Card title="Scheduled Orders">
        <Toggle
          checked={settings.scheduling.enabled}
          onChange={(v) => patchSched({ enabled: v })}
          label="Allow scheduled & pre-orders"
          hint="Customers can pick a future time within your opening hours, even while you're closed."
        />
        {settings.scheduling.enabled && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label="Minimum notice (mins)" type="number" min="0" value={String(settings.scheduling.minLeadMins)} onChange={(e) => patchSched({ minLeadMins: parseInt(e.target.value, 10) || 0 })} />
            <Input label="Book up to (days ahead)" type="number" min="1" max="30" value={String(settings.scheduling.maxDaysAhead)} onChange={(e) => patchSched({ maxDaysAhead: parseInt(e.target.value, 10) || 1 })} />
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Time slots every</label>
              <select
                value={settings.scheduling.slotIntervalMins}
                onChange={(e) => patchSched({ slotIntervalMins: parseInt(e.target.value, 10) })}
                className="w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black"
              >
                {[15, 30, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}
              </select>
            </div>
          </div>
        )}
      </Card>

      <Button type="submit" loading={saving}>Save Settings</Button>
    </form>
  );
}
