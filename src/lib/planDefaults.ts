import type { PlanDefinition } from './types';

export const DEFAULT_PLANS: PlanDefinition[] = [
  {
    id: 'starter',
    name: 'Starter',
    price: 'Free',
    period: 'forever',
    features: ['1 storefront', 'Up to 20 products', 'Bank transfer payments', 'Order management', 'Customer directory', 'Slug URL (kuxtoma.com/store/slug)'],
    highlight: false,
    isActive: true,
  },
  {
    id: 'growth',
    name: 'Growth',
    price: '₦8,999',
    period: '/ month',
    features: ['Everything in Starter', 'Unlimited products', 'Online payments (Paystack / Stripe)', 'Priority vendor approval', 'Analytics dashboard', 'Subdomain URL (store.kuxtoma.com)'],
    highlight: true,
    isActive: true,
  },
  {
    id: 'premium',
    name: 'Premium',
    price: '₦15,999',
    period: '/ month',
    features: ['Everything in Growth', 'Custom domain (yourstore.com)', 'SEO tools', 'Advanced analytics', 'Priority support', 'White-glove onboarding'],
    highlight: false,
    isActive: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    period: 'contact us',
    features: ['Multiple storefronts', 'Dedicated account manager', 'Custom integrations', 'SLA & uptime guarantee', 'White-label option'],
    highlight: false,
    isActive: true,
  },
];
