export const BILLING_PERIODS = [
  { id: 'monthly',   label: '1 Mo',  months: 1,  discount: 0,    savingsBadge: null,       billedSuffix: '/ month' },
  { id: 'quarterly', label: '3 Mo',  months: 3,  discount: 0.10, savingsBadge: 'Save 10%', billedSuffix: '/ mo' },
  { id: 'biannual',  label: '6 Mo',  months: 6,  discount: 0.20, savingsBadge: 'Save 20%', billedSuffix: '/ mo' },
  { id: 'annual',    label: '1 Yr',  months: 12, discount: 0.33, savingsBadge: 'Save 33%', billedSuffix: '/ mo' },
  { id: 'triannual', label: '3 Yr',  months: 36, discount: 0.50, savingsBadge: 'Save 50%', billedSuffix: '/ mo' },
] as const;

export type BillingPeriodId = typeof BILLING_PERIODS[number]['id'];

export function getBillingPeriod(id: BillingPeriodId) {
  return BILLING_PERIODS.find((p) => p.id === id)!;
}

export function calcPrice(baseMonthly: number, periodId: BillingPeriodId) {
  const period = getBillingPeriod(periodId);
  const perMonth = Math.round(baseMonthly * (1 - period.discount));
  const total = perMonth * period.months;
  return { perMonth, total, period };
}

export function formatNaira(amount: number) {
  return '₦' + amount.toLocaleString('en-NG');
}

export function totalBilledLabel(periodId: BillingPeriodId): string {
  switch (periodId) {
    case 'quarterly': return 'billed quarterly';
    case 'biannual':  return 'billed every 6 months';
    case 'annual':    return 'billed annually';
    case 'triannual': return 'billed every 3 years';
    default:          return '';
  }
}

export function periodDisplayName(periodId: BillingPeriodId): string {
  switch (periodId) {
    case 'monthly':   return 'Monthly';
    case 'quarterly': return '3 Months';
    case 'biannual':  return '6 Months';
    case 'annual':    return '1 Year';
    case 'triannual': return '3 Years';
  }
}
