// Pure restaurant helpers: opening hours, scheduled-order slots, modifier
// pricing, and order-status wording. No Firebase dependency.
// Keep in sync with packages/core/restaurant.ts (the web app does not import @kuxtoma/core).
import type {
  DayKey, DayHours, RestaurantSettings, ModifierGroup, ModifierOption,
  OrderItemModifier, FulfillmentType, OrderStatus, DietaryTag, Product,
} from './types';

export const DAY_KEYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const DAY_LABELS: Record<DayKey, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday',
  fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
};

export const DIETARY_TAGS: { value: DietaryTag; label: string }[] = [
  { value: 'vegetarian',  label: 'Vegetarian' },
  { value: 'vegan',       label: 'Vegan' },
  { value: 'halal',       label: 'Halal' },
  { value: 'spicy',       label: 'Spicy' },
  { value: 'gluten_free', label: 'Gluten-free' },
];

export function defaultRestaurantSettings(): RestaurantSettings {
  const day: DayHours = { isOpen: true, open: '09:00', close: '21:00' };
  return {
    hours: { mon: { ...day }, tue: { ...day }, wed: { ...day }, thu: { ...day }, fri: { ...day }, sat: { ...day }, sun: { ...day } },
    timezone: 'Africa/Lagos',
    acceptingOrders: true,
    deliveryEnabled: true,
    pickupEnabled: true,
    prepTimeMins: 20,
    deliveryTimeMins: 30,
    scheduling: { enabled: true, minLeadMins: 60, maxDaysAhead: 7, slotIntervalMins: 30 },
  };
}

/** Settings for a store, filling in defaults for anything not saved yet. */
export function resolveRestaurantSettings(saved?: Partial<RestaurantSettings> | null): RestaurantSettings {
  const d = defaultRestaurantSettings();
  if (!saved) return d;
  return {
    ...d,
    ...saved,
    hours: { ...d.hours, ...(saved.hours ?? {}) },
    scheduling: { ...d.scheduling, ...(saved.scheduling ?? {}) },
  };
}

// ─── Time helpers ─────────────────────────────────────────────────────────────

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function fmtMinutes(mins: number): string {
  const m = ((mins % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m % 60).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

const WEEKDAY_TO_KEY: Record<string, DayKey> = {
  Mon: 'mon', Tue: 'tue', Wed: 'wed', Thu: 'thu', Fri: 'fri', Sat: 'sat', Sun: 'sun',
};

interface LocalParts { year: number; month: number; day: number; minutes: number; dayKey: DayKey; }

function localParts(date: Date, timeZone: string): LocalParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', weekday: 'short',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  return {
    year: Number(get('year')), month: Number(get('month')), day: Number(get('day')),
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
    dayKey: WEEKDAY_TO_KEY[get('weekday')] ?? 'mon',
  };
}

/** Convert a store-local wall-clock time (may exceed 1440 for next-day) to a real Date. */
function zonedToDate(year: number, month: number, day: number, minutes: number, timeZone: string): Date {
  const guess = Date.UTC(year, month - 1, day, 0, minutes);
  const p = localParts(new Date(guess), timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, 0, p.minutes);
  return new Date(guess - (asUtc - guess));
}

function prevDayKey(k: DayKey): DayKey {
  return DAY_KEYS[(DAY_KEYS.indexOf(k) + 6) % 7];
}

/** Window in minutes-from-local-midnight; `end` may exceed 1440 when closing after midnight. */
function windowOf(h: DayHours): { start: number; end: number } | null {
  if (!h.isOpen) return null;
  const start = toMinutes(h.open);
  let end = toMinutes(h.close);
  if (end <= start) end += 1440;
  return { start, end };
}

function isWithinHours(settings: RestaurantSettings, date: Date): boolean {
  const p = localParts(date, settings.timezone);
  const today = windowOf(settings.hours[p.dayKey]);
  if (today && p.minutes >= today.start && p.minutes < Math.min(today.end, 1440)) return true;
  // spill-over from yesterday's overnight window
  const yest = windowOf(settings.hours[prevDayKey(p.dayKey)]);
  return !!yest && yest.end > 1440 && p.minutes < yest.end - 1440;
}

// ─── Open / closed status ─────────────────────────────────────────────────────

export interface OpenStatus {
  state: 'open' | 'closed' | 'paused';
  /** Short customer-facing line, e.g. "Open · closes 9:00 PM" or "Closed · opens Tue 9:00 AM". */
  label: string;
  /** True when a customer can place an ASAP order right now. */
  canOrderNow: boolean;
}

export function getOpenStatus(settings: RestaurantSettings, now: Date = new Date()): OpenStatus {
  if (!settings.acceptingOrders) {
    return { state: 'paused', label: 'Not accepting orders right now', canOrderNow: false };
  }
  const p = localParts(now, settings.timezone);
  if (isWithinHours(settings, now)) {
    const today = windowOf(settings.hours[p.dayKey]);
    const yest = windowOf(settings.hours[prevDayKey(p.dayKey)]);
    const closeMin = today && p.minutes >= today.start ? today.end : (yest?.end ?? 1440) - 1440;
    return { state: 'open', label: `Open · closes ${fmtMinutes(closeMin)}`, canOrderNow: true };
  }
  for (let i = 0; i < 8; i++) {
    const key = DAY_KEYS[(DAY_KEYS.indexOf(p.dayKey) + i) % 7];
    const w = windowOf(settings.hours[key]);
    if (!w) continue;
    if (i === 0 && p.minutes >= w.start) continue; // today's window already passed
    const when = i === 0 ? 'today' : i === 1 ? 'tomorrow' : DAY_LABELS[key].slice(0, 3);
    return { state: 'closed', label: `Closed · opens ${when} ${fmtMinutes(w.start)}`, canOrderNow: false };
  }
  return { state: 'closed', label: 'Closed', canOrderNow: false };
}

// ─── Scheduled orders ─────────────────────────────────────────────────────────

export interface ScheduleSlot {
  value: Date;
  /** "Today", "Tomorrow", or "Tue 24 Sep" */
  dayLabel: string;
  /** "6:30 PM" */
  timeLabel: string;
  dayKey: string; // yyyy-mm-dd, groups slots by day in the UI
}

export function getScheduleSlots(settings: RestaurantSettings, now: Date = new Date()): ScheduleSlot[] {
  const { enabled, minLeadMins, maxDaysAhead, slotIntervalMins } = settings.scheduling;
  if (!enabled || !settings.acceptingOrders) return [];

  const earliest = now.getTime() + minLeadMins * 60_000;
  const latest = now.getTime() + maxDaysAhead * 86_400_000;
  const interval = Math.max(5, slotIntervalMins);
  const slots: ScheduleSlot[] = [];
  const today = localParts(now, settings.timezone);

  for (let offset = 0; offset <= maxDaysAhead; offset++) {
    // Noon UTC-anchored walk over calendar days avoids DST/midnight edge cases.
    const base = new Date(Date.UTC(today.year, today.month - 1, today.day + offset, 12));
    const y = base.getUTCFullYear(), m = base.getUTCMonth() + 1, d = base.getUTCDate();
    const key = DAY_KEYS[(DAY_KEYS.indexOf(today.dayKey) + offset) % 7];
    const w = windowOf(settings.hours[key]);
    if (!w) continue;

    // Round the first slot up to the interval grid.
    const first = Math.ceil(w.start / interval) * interval;
    for (let t = first; t < w.end; t += interval) {
      const at = zonedToDate(y, m, d, t, settings.timezone);
      if (at.getTime() < earliest || at.getTime() > latest) continue;
      slots.push({
        value: at,
        dayLabel: offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow'
          : new Intl.DateTimeFormat('en-GB', { timeZone: settings.timezone, weekday: 'short', day: 'numeric', month: 'short' }).format(at),
        timeLabel: fmtMinutes(t),
        dayKey: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      });
    }
  }
  return slots;
}

/** Re-check a chosen time at submit: still open, and still far enough ahead. */
export function isScheduleTimeValid(settings: RestaurantSettings, when: Date, now: Date = new Date()): boolean {
  if (!settings.scheduling.enabled || !settings.acceptingOrders) return false;
  if (when.getTime() < now.getTime() + settings.scheduling.minLeadMins * 60_000 - 60_000) return false;
  if (when.getTime() > now.getTime() + settings.scheduling.maxDaysAhead * 86_400_000) return false;
  return isWithinHours(settings, when);
}

/** Estimated ready/arrival time in minutes for an ASAP order. */
export function estimateMinutes(settings: RestaurantSettings, fulfillment: FulfillmentType, items: Pick<Product, 'prepTimeMins'>[] = []): number {
  const prep = Math.max(settings.prepTimeMins, ...items.map((i) => i.prepTimeMins ?? 0));
  return fulfillment === 'delivery' ? prep + settings.deliveryTimeMins : prep;
}

/** "Tue 24 Sep, 6:30 PM" in the restaurant's time zone (used on orders and tracking). */
export function formatScheduledTime(when: Date, timeZone = 'Africa/Lagos'): string {
  const day = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short' }).format(when);
  const p = localParts(when, timeZone);
  return `${day}, ${fmtMinutes(p.minutes)}`;
}

// ─── Modifiers ────────────────────────────────────────────────────────────────

/** groupId → selected option ids */
export type ModifierSelection = Record<string, string[]>;

export function newModifierGroup(): ModifierGroup {
  const id = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  return { id: id(), name: '', required: false, minSelect: 0, maxSelect: 1, options: [{ id: id(), name: '', price: 0 }] };
}

/** Drop blank rows and derive min/max so saved data is always consistent. */
export function normalizeModifierGroups(groups: ModifierGroup[]): ModifierGroup[] {
  return groups
    .map((g) => {
      const options: ModifierOption[] = g.options
        .filter((o) => o.name.trim())
        .map((o) => ({ ...o, name: o.name.trim(), price: Number.isFinite(o.price) && o.price > 0 ? o.price : 0 }));
      const multi = g.maxSelect > 1;
      const maxSelect = multi ? Math.min(Math.max(2, g.maxSelect), Math.max(2, options.length)) : 1;
      return { ...g, name: g.name.trim(), options, maxSelect, minSelect: g.required ? 1 : 0 };
    })
    .filter((g) => g.name && g.options.length > 0);
}

export function validateModifierSelection(groups: ModifierGroup[] | undefined, selection: ModifierSelection): string | null {
  for (const g of groups ?? []) {
    const picked = selection[g.id] ?? [];
    const min = g.required ? Math.max(1, g.minSelect) : g.minSelect;
    if (picked.length < min) {
      return min === 1 ? `Choose an option for "${g.name}"` : `Choose at least ${min} for "${g.name}"`;
    }
    if (picked.length > g.maxSelect) return `Choose at most ${g.maxSelect} for "${g.name}"`;
    for (const id of picked) {
      const opt = g.options.find((o) => o.id === id);
      if (!opt) return `"${g.name}" has an option that's no longer available`;
      if (opt.isSoldOut) return `"${opt.name}" is sold out`;
    }
  }
  return null;
}

export function resolveModifiers(groups: ModifierGroup[] | undefined, selection: ModifierSelection): OrderItemModifier[] {
  const out: OrderItemModifier[] = [];
  for (const g of groups ?? []) {
    for (const id of selection[g.id] ?? []) {
      const opt: ModifierOption | undefined = g.options.find((o) => o.id === id);
      if (opt) out.push({ groupName: g.name, optionName: opt.name, price: opt.price });
    }
  }
  return out;
}

/** Unit price for a cart line: sale/base price plus modifier extras. */
export function unitPriceWithModifiers(product: Pick<Product, 'price' | 'salePrice'>, modifiers: OrderItemModifier[]): number {
  const base = product.salePrice != null && product.salePrice > 0 && product.salePrice < product.price ? product.salePrice : product.price;
  return base + modifiers.reduce((s, m) => s + m.price, 0);
}

/** Stable cart-line key so the same item + same add-ons merge, different add-ons don't. */
export function cartLineKey(productId: string, modifiers: OrderItemModifier[], note?: string): string {
  const mods = modifiers.map((m) => `${m.groupName}:${m.optionName}`).sort().join('|');
  return `${productId}#${mods}#${(note ?? '').trim().toLowerCase()}`;
}

// ─── Order status wording / flow ─────────────────────────────────────────────

export function restaurantStatusLabel(status: OrderStatus, fulfillment: FulfillmentType = 'delivery'): string {
  switch (status) {
    case 'pending_payment': return 'Awaiting payment';
    case 'paid':            return 'New order';
    case 'processing':      return 'Preparing';
    case 'ready':           return fulfillment === 'pickup' ? 'Ready for pickup' : 'Ready';
    case 'shipped':         return 'Out for delivery';
    case 'delivered':       return fulfillment === 'pickup' ? 'Collected' : 'Delivered';
    case 'cancelled':       return 'Cancelled';
  }
}

/** Customer/vendor-facing status text: food wording for restaurant orders, plain text otherwise. */
export function orderStatusText(o: { status: OrderStatus; fulfillmentType?: FulfillmentType }): string {
  return o.fulfillmentType ? restaurantStatusLabel(o.status, o.fulfillmentType) : o.status.replace(/_/g, ' ');
}

/** Statuses a vendor steps through, in order, for each fulfillment type. */
export function restaurantStatusFlow(fulfillment: FulfillmentType = 'delivery'): OrderStatus[] {
  return fulfillment === 'pickup'
    ? ['paid', 'processing', 'ready', 'delivered']
    : ['paid', 'processing', 'shipped', 'delivered'];
}
