/** What each paid plan opens up. Everything else is open to every shop. */
const NEEDS = {
  unlimitedProducts: ['growth', 'premium', 'enterprise'],
  onlinePayments:    ['growth', 'premium', 'enterprise'],
  subdomain:         ['growth', 'premium', 'enterprise'],
  customDomain:      ['premium', 'enterprise'],
};

export const STARTER_PRODUCT_LIMIT = 20;
export const CUSTOM_DOMAIN_PLANS = NEEDS.customDomain;

/** `subscriptionsOn` is false only when an admin has switched subscriptions off: then every shop gets everything. */
export function planAllows(plan: string | undefined, feature: keyof typeof NEEDS, subscriptionsOn: boolean | null): boolean {
  return subscriptionsOn === false || NEEDS[feature].includes(plan ?? 'starter');
}
