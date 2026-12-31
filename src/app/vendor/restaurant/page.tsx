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
        className="kd-switch"
      />
      <span>
        <span className="field-label block text-ink">{label}</span>
        {hint && <span className="mt-0.5 block text-[0.75rem] text-muted">{hint}</span>}
      </span>
    </label>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-ui border border-hairline bg-page">
      <div className="border-b border-hairline px-6 py-4">
        <p className="field-label text-ink">{title}</p>
      </div>
      <div className="space-y-4 px-6 py-5">{children}</div>
    </div>
  );
}

const timeCls = 'rounded-ui border border-hairline px-3 py-2 text-sm bg-soft focus:outline-none focus:border-ink disabled:opacity-40';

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

  if (loading) return <div className="text-sm text-muted">Loading...</div>;

  if (store && store.storeType !== 'restaurant') {
    return (
      <div className="max-w-2xl space-y-3 rounded-ui border border-hairline bg-page px-6 py-5">
        <p className="text-sm text-ink">This page is only for Restaurant stores.</p>
        <Link href="/vendor/settings/profile" className="link-draw text-[0.8125rem] text-ink">
          Change business type
        </Link>
      </div>
    );
  }

  const status = getOpenStatus(settings);
  const statusColor = status.state === 'open' ? 'bg-success' : status.state === 'paused' ? 'bg-warning' : 'bg-danger';

  return (
    <form onSubmit={handleSave} className="space-y-4 w-full">
      <div className="flex items-end justify-between gap-4">
        <div>
        <h1 className="kd-title">Hours &amp; Ordering</h1>
        <p className="mt-2 flex items-center gap-2 text-xs text-muted">
          <span className={`h-2 w-2 rounded-full ${statusColor}`} /> Right now: {status.label}
        </p>
        </div>
        <Button type="submit" loading={saving}>Save Settings</Button>
      </div>

      <div className="kd-two is-even">
      <Card title="Opening Hours">
        <div className="divide-y divide-hairline">
          {DAY_KEYS.map((k) => {
            const d = settings.hours[k];
            return (
              <div key={k} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                <div className="w-36">
                  <Toggle checked={d.isOpen} onChange={(v) => patchDay(k, { isOpen: v })} label={DAY_LABELS[k]} />
                </div>
                {d.isOpen ? (
                  <div className="flex items-center gap-2">
                    <input type="time" value={d.open} onChange={(e) => patchDay(k, { open: e.target.value })} className={timeCls} />
                    <span className="text-xs text-muted">to</span>
                    <input type="time" value={d.close} onChange={(e) => patchDay(k, { close: e.target.value })} className={timeCls} />
                    {d.close && d.open && d.close <= d.open && (
                      <span className="text-[0.75rem] text-muted">closes next day</span>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-muted">Closed</span>
                )}
              </div>
            );
          })}
        </div>
        <button
          type="button" onClick={copyMondayToAll}
          className="rounded-full border border-hairline px-4 font-medium text-ink"
        >
          Copy Monday to all days
        </button>
        <p className="text-[0.8125rem] text-muted">Times are in {settings.timezone.replace('_', ' ')} time.</p>
      </Card>

        <div className="space-y-3">
      <Card title="Accepting Orders">
        <Toggle
          checked={settings.acceptingOrders}
          onChange={(v) => patch({ acceptingOrders: v })}
          label="Accept orders"
          hint="Turn off to pause everything immediately (kitchen overloaded, closing early). Customers can't order or schedule while paused."
        />
      </Card>

      <Card title="Pickup & Delivery">
        <Toggle checked={settings.deliveryEnabled} onChange={(v) => patch({ deliveryEnabled: v })} label="Delivery" />
        <Toggle checked={settings.pickupEnabled} onChange={(v) => patch({ pickupEnabled: v })} label="Pickup" hint="Customers collect from your address on your store profile." />
        <div className="kd-fields is-odd pt-1">
          <Input label="Minimum order (₦)" type="number" min="0" placeholder="0" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
          <Input label="Prep time (mins)" type="number" min="0" value={String(settings.prepTimeMins)} onChange={(e) => patch({ prepTimeMins: parseInt(e.target.value, 10) || 0 })} />
          <Input label="Delivery time (mins)" type="number" min="0" value={String(settings.deliveryTimeMins)} onChange={(e) => patch({ deliveryTimeMins: parseInt(e.target.value, 10) || 0 })} />
        </div>
        <p className="text-[0.8125rem] text-muted">
          Delivery fees are set in <Link href="/vendor/settings/delivery" className="underline">Delivery Zones</Link>. Pickup orders are always free.
        </p>
      </Card>

        </div>
      <Card title="Scheduled Orders">
        <Toggle
          checked={settings.scheduling.enabled}
          onChange={(v) => patchSched({ enabled: v })}
          label="Allow scheduled & pre-orders"
          hint="Customers can pick a future time within your opening hours, even while you're closed."
        />
        {settings.scheduling.enabled && (
          <div className="kd-fields is-three">
            <Input label="Minimum notice (mins)" type="number" min="0" value={String(settings.scheduling.minLeadMins)} onChange={(e) => patchSched({ minLeadMins: parseInt(e.target.value, 10) || 0 })} />
            <Input label="Book up to (days ahead)" type="number" min="1" max="30" value={String(settings.scheduling.maxDaysAhead)} onChange={(e) => patchSched({ maxDaysAhead: parseInt(e.target.value, 10) || 1 })} />
            <div className="flex flex-col gap-1.5">
              <label className="field-label text-ink">Time slots every</label>
              <select
                value={settings.scheduling.slotIntervalMins}
                onChange={(e) => patchSched({ slotIntervalMins: parseInt(e.target.value, 10) })}
                className="w-full rounded-ui border border-hairline bg-soft px-4 py-3 text-sm focus:border-ink focus:outline-none"
              >
                {[15, 30, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}
              </select>
            </div>
          </div>
        )}
      </Card>

      </div>
      <Button type="submit" loading={saving} className="w-full lg:hidden">Save Settings</Button>
    </form>
  );
}
