import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '../../../../../config/firebase-admin';
import { verifyAdmin } from '@/lib/api-auth';
import { FieldValue } from 'firebase-admin/firestore';

const ARTICLES = [
  {
    title: 'How do I set up my store for the first time?',
    category: 'Getting Started',
    body: 'After registering, go to Settings → Profile & Store to complete your setup:\n\n1. Upload your store logo and banner image\n2. Write a short store description\n3. Add your contact email and phone number\n4. Set your store category\n\nOnce saved, your storefront will go live at your Kuxtoma link. Customers can browse and order immediately.',
    order: 0,
    isPublished: true,
  },
  {
    title: 'How do I add and manage products?',
    category: 'Getting Started',
    body: 'To add a product, tap the Products tab and press the + button.\n\nFill in:\n• Product name and description\n• Price (and sale price if on discount)\n• Stock quantity\n• Category\n• Up to 5 product images\n\nYou can edit or delete any product at any time. Toggle a product inactive to hide it from customers without deleting it. Starter plan vendors are limited to 20 active products — upgrade to Growth or higher for unlimited products.',
    order: 1,
    isPublished: true,
  },
  {
    title: 'How do I receive and fulfil orders?',
    category: 'Orders',
    body: 'When a customer places an order you will receive a notification. To fulfil it:\n\n1. Open the Orders tab and find the new order\n2. Review the items, quantities, and delivery address\n3. If the customer paid by bank transfer, verify the payment receipt they uploaded\n4. Mark the order as Processing once you start preparing it\n5. Mark it as Shipped when dispatched — the customer is notified automatically\n6. Mark it as Delivered when the customer confirms receipt\n\nFilter orders by status (Pending, Paid, Processing, Shipped, Delivered, Cancelled) to manage your queue efficiently.',
    order: 2,
    isPublished: true,
  },
  {
    title: 'How do payment methods work?',
    category: 'Payments',
    body: 'Kuxtoma supports two payment methods you can enable from Settings → Payment Methods:\n\nBank Transfer — Customers transfer directly to your bank account and upload a receipt. You manually confirm it and mark the order Paid.\n\nPaystack (Card / Online) — Customers pay by card. Funds settle to your Paystack subaccount within 24–48 hours.\n\nYou can enable both simultaneously so customers can choose at checkout.',
    order: 3,
    isPublished: true,
  },
  {
    title: 'How do I set up delivery zones and fees?',
    category: 'Delivery',
    body: 'Go to Settings → Delivery Zones to configure delivery:\n\n• Global default fee — charged when no zone matches the customer\'s state\n• Free delivery threshold — orders above this amount get free delivery\n• Zones — create named zones (e.g. "Lagos", "Abuja") with specific fees\n\nWhen a customer enters their address at checkout the system matches their state to the closest zone automatically. Leave the threshold at 0 to disable free delivery.',
    order: 4,
    isPublished: true,
  },
  {
    title: 'How does the referral programme work?',
    category: 'Growth',
    body: 'Every vendor gets a unique referral link from the Referrals page.\n\nShare your link with other business owners. When someone signs up using your link and upgrades to a paid plan, you earn a commission on their subscription.\n\nEarnings appear in your Referrals dashboard as Available Balance. Once you reach the minimum withdrawal threshold, submit a withdrawal request with your bank details. Withdrawals are processed within 3–5 business days.',
    order: 5,
    isPublished: true,
  },
  {
    title: 'How do I upgrade or change my plan?',
    category: 'Billing',
    body: 'Go to Plan & Billing to see your current plan and what each tier includes.\n\nTo upgrade:\n1. Tap the plan you want\n2. Choose your billing period (monthly, quarterly, or annual)\n3. Apply a promo code if you have one\n4. Pay by card (Paystack) or bank transfer\n\nYour new plan activates immediately after payment is confirmed. Referral balance is applied automatically as a discount. You can upgrade at any time — downgrading takes effect at the next billing cycle.',
    order: 6,
    isPublished: true,
  },
];

export async function POST(req: NextRequest) {
  const adminUid = await verifyAdmin(req);
  if (!adminUid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const db = getAdminDb();

    const existing = await db.collection('helpArticles').limit(1).get();
    if (!existing.empty) {
      return NextResponse.json({ message: 'Help articles already seeded', count: 0 });
    }

    const batch = db.batch();
    for (const article of ARTICLES) {
      const ref = db.collection('helpArticles').doc();
      batch.set(ref, {
        ...article,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();

    return NextResponse.json({ message: 'Seeded successfully', count: ARTICLES.length });
  } catch (err) {
    console.error('[admin/seed-help]', err);
    return NextResponse.json({ error: 'Seeding failed' }, { status: 500 });
  }
}
