/**
 * wa.me links only work with a full international number: digits only, no
 * leading zero. Vendors often type the local format (0803...), so treat
 * numbers without a country code as Nigerian.
 */
export function toWhatsAppNumber(raw: string): string {
  const hasPlus = raw.trim().startsWith('+');
  const digits = raw.replace(/\D/g, '').replace(/^00/, '');

  if (/^0\d{10}$/.test(digits)) return `234${digits.slice(1)}`;
  if (/^2340\d{10}$/.test(digits)) return `234${digits.slice(4)}`;
  if (!hasPlus && /^[789]\d{9}$/.test(digits)) return `234${digits}`;
  return digits;
}
