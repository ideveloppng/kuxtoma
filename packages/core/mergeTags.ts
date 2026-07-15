const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

export interface VendorMergeData {
  firstName:    string;
  storeName:    string;
  storeUrl:     string;
  storeSlug:    string;
  dashboardUrl: string;
  hasProducts:  boolean;
  hasPayment:   boolean;
  hasDelivery:  boolean;
  hasCustomUrl: boolean;
}

export function getStoreUrl(slug: string, subdomain?: string): string {
  return subdomain
    ? `https://${subdomain}.kuxtoma.com`
    : `${BASE_URL}/${slug}`;
}

export function getFirstName(displayName: string): string {
  return displayName?.split(' ')[0]?.trim() || 'there';
}

function check(ok: boolean): string {
  return ok ? '✅' : '❌';
}

export function resolveMergeTags(text: string, data: VendorMergeData): string {
  return text
    .replace(/\{\{first_name\}\}/g,    data.firstName    || 'there')
    .replace(/\{\{store_name\}\}/g,    data.storeName    || 'your store')
    .replace(/\{\{store_url\}\}/g,     data.storeUrl     || 'your store')
    .replace(/\{\{store_slug\}\}/g,    data.storeSlug    || '')
    .replace(/\{\{dashboard_url\}\}/g, data.dashboardUrl)
    .replace(/\{\{products_status\}\}/g,  check(data.hasProducts))
    .replace(/\{\{payment_status\}\}/g,   check(data.hasPayment))
    .replace(/\{\{delivery_status\}\}/g,  check(data.hasDelivery))
    .replace(/\{\{url_status\}\}/g,       check(data.hasCustomUrl));
}

// Converts resolved plain-text body to safe email HTML
export function bodyToHtml(resolvedBody: string): string {
  const escaped = resolvedBody
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return escaped
    // auto-link bare kuxtoma.com/... URLs
    .replace(/(kuxtoma\.com\/[^\s<]+)/g,
      '<a href="https://$1" style="color:#6B6CF4;text-decoration:underline;">$1</a>')
    // auto-link full https:// URLs
    .replace(/(https?:\/\/[^\s<]+)/g,
      '<a href="$1" style="color:#6B6CF4;text-decoration:underline;">$1</a>')
    .replace(/\n/g, '<br>');
}
