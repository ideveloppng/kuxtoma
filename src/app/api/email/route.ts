import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';

// Initialised lazily so the constructor runs at request time, not module load time
let resend: Resend;

const FROM    = process.env.RESEND_FROM_EMAIL ?? 'Kuxtoma <onboarding@resend.dev>';
const ADMIN   = process.env.ADMIN_EMAIL ?? 'contact.codecraftdevelopers@gmail.com';
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

// ─── Currency helper ──────────────────────────────────────────────────────────

function fmt(n: number) {
  return `₦${n.toLocaleString('en-NG')}`;
}

// ─── Base HTML layout ─────────────────────────────────────────────────────────

function layout(title: string, content: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title></head>
<body style="margin:0;padding:0;background:#F5F5F5;font-family:Arial,Helvetica,sans-serif;">
<div style="max-width:580px;margin:32px auto;background:#ffffff;border:1px solid #E5E5E5;">
  <div style="background:#0A0A0A;padding:20px 32px;">
    <span style="color:#ffffff;font-size:14px;font-weight:700;letter-spacing:3px;text-transform:uppercase;">KUXTOMA</span>
  </div>
  <div style="padding:32px 32px 24px;">
    ${content}
  </div>
  <div style="background:#F5F5F5;padding:16px 32px;border-top:1px solid #E5E5E5;">
    <p style="color:#AAAAAA;font-size:11px;margin:0;line-height:1.6;">
      &copy; 2026 Kuxtoma &mdash; Multi-vendor e-commerce platform.<br>
      This is an automated message, please do not reply to this email.
    </p>
  </div>
</div>
</body></html>`;
}

// ─── Shared UI helpers ────────────────────────────────────────────────────────

const divider = `<div style="border-top:1px solid #E5E5E5;margin:24px 0;"></div>`;

function heading(text: string) {
  return `<h1 style="font-size:22px;font-weight:700;color:#0A0A0A;margin:0 0 8px;letter-spacing:-0.5px;">${text}</h1>`;
}

function para(text: string, muted = false) {
  return `<p style="font-size:14px;color:${muted ? '#737373' : '#0A0A0A'};margin:0 0 12px;line-height:1.6;">${text}</p>`;
}

function label(k: string, v: string) {
  return `<tr>
    <td style="padding:8px 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#737373;width:160px;vertical-align:top;">${k}</td>
    <td style="padding:8px 0;font-size:14px;color:#0A0A0A;font-weight:600;">${v}</td>
  </tr>`;
}

function table(rows: [string, string][]) {
  return `<table style="width:100%;border-collapse:collapse;margin:16px 0;">${rows.map(([k, v]) => label(k, v)).join('')}</table>`;
}

function btn(text: string, href: string) {
  return `<a href="${href}" style="display:inline-block;background:#0A0A0A;color:#ffffff;text-decoration:none;padding:12px 28px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;margin:16px 0;">${text}</a>`;
}

function badge(text: string) {
  return `<span style="display:inline-block;background:#F5F5F5;color:#737373;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:4px 10px;border:1px solid #E5E5E5;">${text}</span>`;
}

// ─── Email templates ──────────────────────────────────────────────────────────

function orderConfirmationHtml(d: {
  customerName: string; orderId: string; storeName: string; storeSlug: string;
  items: { name: string; qty: number; price: number }[];
  subtotal: number; shippingFee: number; total: number;
  paymentMethod: string; bankName?: string; bankAccount?: string; bankAccountName?: string;
}) {
  const itemRows = d.items.map((i) =>
    `<tr>
      <td style="padding:8px 0;font-size:13px;color:#0A0A0A;border-bottom:1px solid #F0F0F0;">${i.name}</td>
      <td style="padding:8px 0;font-size:13px;color:#737373;text-align:center;border-bottom:1px solid #F0F0F0;">×${i.qty}</td>
      <td style="padding:8px 0;font-size:13px;color:#0A0A0A;font-weight:600;text-align:right;border-bottom:1px solid #F0F0F0;">${fmt(i.price * i.qty)}</td>
    </tr>`
  ).join('');

  const bankSection = d.paymentMethod === 'bank_transfer' && d.bankName ? `
    ${divider}
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#737373;margin:0 0 12px;">Bank Transfer Details</p>
    <div style="background:#F9F9F9;border:1px solid #E5E5E5;padding:16px 20px;">
      ${table([
        ['Bank', d.bankName!],
        ['Account Number', d.bankAccount!],
        ['Account Name', d.bankAccountName!],
        ['Amount', fmt(d.total)],
        ['Reference', `ORD-${d.orderId.slice(0, 8).toUpperCase()}`],
      ])}
      <p style="font-size:12px;color:#737373;margin:8px 0 0;">Please use the reference above as your transfer description. Your order will be processed once payment is confirmed.</p>
    </div>` : '';

  return layout('Order Confirmation', `
    ${heading('Order Confirmed!')}
    ${para(`Hi ${d.customerName}, your order has been placed successfully with <strong>${d.storeName}</strong>.`)}
    ${divider}
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#737373;margin:0 0 12px;">Order Summary</p>
    <table style="width:100%;border-collapse:collapse;">
      <thead>
        <tr>
          <th style="text-align:left;font-size:11px;color:#737373;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:0 0 8px;border-bottom:2px solid #0A0A0A;">Item</th>
          <th style="text-align:center;font-size:11px;color:#737373;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:0 0 8px;border-bottom:2px solid #0A0A0A;">Qty</th>
          <th style="text-align:right;font-size:11px;color:#737373;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:0 0 8px;border-bottom:2px solid #0A0A0A;">Total</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-top:8px;">
      <tr><td style="padding:4px 0;font-size:13px;color:#737373;">Subtotal</td><td style="text-align:right;font-size:13px;color:#737373;">${fmt(d.subtotal)}</td></tr>
      <tr><td style="padding:4px 0;font-size:13px;color:#737373;">Delivery</td><td style="text-align:right;font-size:13px;color:#737373;">${fmt(d.shippingFee)}</td></tr>
      <tr style="border-top:1px solid #E5E5E5;"><td style="padding:8px 0;font-size:14px;font-weight:700;color:#0A0A0A;">Total</td><td style="text-align:right;font-size:14px;font-weight:700;color:#0A0A0A;">${fmt(d.total)}</td></tr>
    </table>
    ${bankSection}
    ${divider}
    ${btn('Track Your Order', `${BASE_URL}/store/${d.storeSlug}/track?orderId=${d.orderId}`)}
  `);
}

function vendorNewOrderHtml(d: {
  vendorName: string; storeName: string; orderId: string;
  customerName: string; total: number;
  items: { name: string; qty: number; price: number }[];
  paymentMethod: string;
}) {
  return layout('New Order Received', `
    ${heading('New Order!')}
    ${para(`Hi ${d.vendorName}, you have a new order in <strong>${d.storeName}</strong>.`)}
    ${table([
      ['Order ID', `#${d.orderId.slice(0, 12)}`],
      ['Customer', d.customerName],
      ['Items', d.items.map((i) => `${i.name} ×${i.qty}`).join(', ')],
      ['Total', fmt(d.total)],
      ['Payment', d.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online'],
    ])}
    ${d.paymentMethod === 'bank_transfer'
      ? `<div style="background:#FEF9C3;border:1px solid #FDE68A;padding:12px 16px;margin:16px 0;font-size:13px;color:#92400E;">⚠️ This order requires bank transfer verification. Please review the receipt once uploaded.</div>`
      : ''}
    ${divider}
    ${btn('View Order', `${BASE_URL}/vendor/orders`)}
  `);
}

function orderStatusUpdateHtml(d: {
  customerName: string; storeName: string; storeSlug: string;
  orderId: string; status: string; total: number;
}) {
  const statusLabels: Record<string, string> = {
    paid: 'Payment Confirmed',
    processing: 'Order is Being Processed',
    shipped: 'Your Order Has Been Shipped',
    delivered: 'Order Delivered',
    cancelled: 'Order Cancelled',
  };
  const label = statusLabels[d.status] ?? d.status.replace('_', ' ');
  return layout(`Order Update: ${label}`, `
    ${heading(label)}
    ${para(`Hi ${d.customerName}, your order from <strong>${d.storeName}</strong> has been updated.`)}
    ${table([
      ['Order', `#${d.orderId.slice(0, 12)}`],
      ['Status', d.status.replace('_', ' ').toUpperCase()],
      ['Total', fmt(d.total)],
    ])}
    ${d.status === 'shipped'
      ? para('Your order is on its way! You will be notified once it arrives.', true)
      : d.status === 'delivered'
        ? para('Your order has arrived. We hope you love it! Please leave a review on the product page.', true)
        : ''}
    ${divider}
    ${btn('View Order', `${BASE_URL}/store/${d.storeSlug}/account?tab=orders`)}
  `);
}

function vendorBankTransferAlertHtml(d: {
  vendorName: string; storeName: string; orderId: string;
  customerName: string; total: number; receiptUrl?: string;
}) {
  return layout('Bank Transfer Receipt Uploaded', `
    ${heading('Payment Receipt Submitted')}
    ${para(`Hi ${d.vendorName}, a customer has submitted a bank transfer receipt for an order in <strong>${d.storeName}</strong>.`)}
    ${table([
      ['Order', `#${d.orderId.slice(0, 12)}`],
      ['Customer', d.customerName],
      ['Amount', fmt(d.total)],
    ])}
    ${d.receiptUrl ? `<p style="font-size:13px;color:#0A0A0A;margin:12px 0;">A payment receipt has been uploaded. Please verify the transfer in your bank account.</p>` : ''}
    ${divider}
    ${btn('Verify Payment', `${BASE_URL}/vendor/orders`)}
  `);
}

function storeApprovedHtml(d: { vendorName: string; storeName: string; storeSlug: string }) {
  return layout('Your Store is Approved', `
    ${heading('Congratulations! 🎉')}
    ${para(`Hi ${d.vendorName}, your store <strong>${d.storeName}</strong> has been approved and is now live on Kuxtoma.`)}
    ${para('You can now start adding products and receiving orders.')}
    ${divider}
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#737373;margin:0 0 8px;">Your Store URL</p>
    <p style="font-size:14px;font-family:monospace;color:#0A0A0A;background:#F5F5F5;padding:10px 14px;border:1px solid #E5E5E5;">${BASE_URL}/store/${d.storeSlug}</p>
    ${divider}
    ${btn('Go to Vendor Dashboard', `${BASE_URL}/vendor`)}
  `);
}

function storeRejectedHtml(d: { vendorName: string; storeName: string; reason?: string }) {
  return layout('Store Application Update', `
    ${heading('Application Not Approved')}
    ${para(`Hi ${d.vendorName}, unfortunately your application for <strong>${d.storeName}</strong> was not approved at this time.`)}
    ${d.reason ? `<div style="background:#F5F5F5;border-left:3px solid #0A0A0A;padding:12px 16px;margin:16px 0;font-size:13px;color:#737373;">${d.reason}</div>` : ''}
    ${para('If you believe this is an error or would like to reapply with updated information, please contact our support team.', true)}
    ${divider}
    ${btn('Contact Support', `${BASE_URL}/contact`)}
  `);
}

function storeSuspendedHtml(d: { vendorName: string; storeName: string }) {
  return layout('Store Suspended', `
    ${heading('Store Suspended')}
    ${para(`Hi ${d.vendorName}, your store <strong>${d.storeName}</strong> has been suspended.`)}
    ${para('Your store and products are temporarily unavailable to customers. Please contact support for more information.', true)}
    ${divider}
    ${btn('Contact Support', `${BASE_URL}/contact`)}
  `);
}

function vendorLowStockHtml(d: {
  vendorName: string; storeName: string; productName: string; stock: number;
}) {
  return layout('Low Stock Alert', `
    ${heading('Low Stock Alert')}
    ${para(`Hi ${d.vendorName}, a product in <strong>${d.storeName}</strong> is running low and may need restocking.`)}
    ${table([
      ['Product', d.productName],
      ['Remaining Stock', `${d.stock} unit${d.stock !== 1 ? 's' : ''}`],
    ])}
    ${para('Restock soon to avoid missing orders.', true)}
    ${divider}
    ${btn('Manage Products', `${BASE_URL}/vendor/products`)}
  `);
}

function adminNewVendorHtml(d: { storeName: string; vendorEmail: string; category: string }) {
  return layout('New Vendor Application', `
    ${heading('New Vendor Application')}
    ${para('A new vendor has applied to open a store on Kuxtoma.')}
    ${table([
      ['Store Name', d.storeName],
      ['Email', d.vendorEmail],
      ['Category', d.category],
    ])}
    ${divider}
    ${btn('Review Application', `${BASE_URL}/admin/vendors`)}
  `);
}

function adminPlanUpgradeHtml(d: {
  storeName: string; vendorEmail: string;
  currentPlan: string; requestedPlan: string; amount: string;
}) {
  return layout('Plan Upgrade Request', `
    ${heading('New Plan Upgrade Request')}
    ${para('A vendor has submitted a plan upgrade request with payment proof.')}
    ${table([
      ['Store', d.storeName],
      ['Email', d.vendorEmail],
      ['From', d.currentPlan],
      ['To', d.requestedPlan],
      ['Amount', d.amount],
    ])}
    ${divider}
    ${btn('Review Request', `${BASE_URL}/admin/subscriptions`)}
  `);
}

function vendorPlanApprovedHtml(d: { vendorName: string; planName: string; storeName: string }) {
  return layout('Plan Upgrade Approved', `
    ${heading('Plan Upgraded!')}
    ${para(`Hi ${d.vendorName}, your upgrade request for <strong>${d.storeName}</strong> has been approved.`)}
    ${para(`You are now on the <strong>${d.planName}</strong> plan. Your new features are active immediately.`)}
    ${divider}
    ${btn('View Your Plan', `${BASE_URL}/vendor/plan`)}
  `);
}

function vendorPlanRejectedHtml(d: { vendorName: string; planName: string; storeName: string; notes?: string }) {
  return layout('Plan Upgrade Update', `
    ${heading('Upgrade Request Not Approved')}
    ${para(`Hi ${d.vendorName}, unfortunately we could not process your upgrade to the <strong>${d.planName}</strong> plan for <strong>${d.storeName}</strong>.`)}
    ${d.notes ? `<div style="background:#F5F5F5;border-left:3px solid #0A0A0A;padding:12px 16px;margin:16px 0;font-size:13px;color:#737373;">${d.notes}</div>` : ''}
    ${para('Please contact support if you have questions or would like to retry.', true)}
    ${divider}
    ${btn('Contact Support', `${BASE_URL}/contact`)}
  `);
}

function vendorReturnRequestHtml(d: {
  vendorName: string; storeName: string; orderId: string;
  customerName: string; customerEmail: string; customerWhatsapp?: string; reason: string;
}) {
  const contactRows: [string, string][] = [
    ['Order ID', `#${d.orderId.slice(0, 12)}`],
    ['Customer', d.customerName],
    ['Email',    d.customerEmail],
  ];
  if (d.customerWhatsapp) contactRows.push(['WhatsApp', d.customerWhatsapp]);
  return layout('Return Request Received', `
    ${heading('Return Request')}
    ${para(`Hi ${d.vendorName}, a customer has requested a return for an order in <strong>${d.storeName}</strong>.`)}
    ${table(contactRows)}
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#737373;margin:0 0 8px;">Reason for Return</p>
    <div style="background:#F5F5F5;border-left:3px solid #0A0A0A;padding:12px 16px;margin:0 0 16px;font-size:13px;color:#737373;line-height:1.6;">${d.reason}</div>
    ${para('Please reach out to the customer to arrange the return or issue a refund.', true)}
    ${d.customerWhatsapp ? `<p style="font-size:13px;margin:8px 0 16px;"><a href="https://wa.me/${d.customerWhatsapp.replace(/\D/g, '')}" style="color:#0A0A0A;font-weight:700;">Chat on WhatsApp →</a></p>` : ''}
    ${divider}
    ${btn('View Return Request', `${BASE_URL}/vendor/returns`)}
  `);
}

function adminNewInfluencerHtml(d: { influencerName: string; influencerEmail: string; referralCode: string }) {
  return layout('New Influencer Sign-Up', `
    ${heading('New Influencer Partner')}
    ${para('A new influencer has signed up to join the Kuxtoma Partner Programme.')}
    ${table([
      ['Name',          d.influencerName],
      ['Email',         d.influencerEmail],
      ['Referral Code', d.referralCode],
    ])}
    ${divider}
    ${btn('View in Admin', `${BASE_URL}/admin/influencers`)}
  `);
}

function influencerWelcomeHtml(d: { influencerName: string; referralCode: string }) {
  const referralLink = `${BASE_URL}/vendor/register?ref=${d.referralCode}`;
  return layout('Welcome to the Kuxtoma Partner Programme', `
    ${heading("You're in!")}
    ${para(`Hi ${d.influencerName}, your Kuxtoma Partner account is now live. Start sharing your referral link and earn a commission every time a vendor you refer subscribes to a paid plan.`)}
    ${divider}
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#737373;margin:0 0 8px;">Your Referral Code</p>
    <p style="font-size:28px;font-family:monospace;font-weight:700;color:#0A0A0A;background:#F5F5F5;padding:14px 20px;border:1px solid #E5E5E5;letter-spacing:6px;margin:0 0 16px;">${d.referralCode}</p>
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#737373;margin:0 0 8px;">Your Vendor Sign-Up Link</p>
    <p style="font-size:13px;font-family:monospace;color:#0A0A0A;background:#F5F5F5;padding:10px 14px;border:1px solid #E5E5E5;word-break:break-all;margin:0 0 16px;">${referralLink}</p>
    ${divider}
    <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#737373;margin:0 0 12px;">How It Works</p>
    ${para('01 &nbsp; Share your code or link with potential vendors.', true)}
    ${para('02 &nbsp; When a vendor signs up using your code and subscribes to a paid plan, you earn a commission.', true)}
    ${para('03 &nbsp; Commissions are confirmed after a short hold period, then paid directly to your bank account.', true)}
    ${divider}
    ${btn('Go to Your Dashboard', `${BASE_URL}/influencer`)}
  `);
}

function influencerPayoutRequestHtml(d: {
  influencerName: string; influencerEmail: string;
  confirmedAmount: number; bankName: string;
  bankAccountNumber: string; bankAccountName: string;
}) {
  return layout('Payout Request', `
    ${heading('Influencer Payout Request')}
    ${para(`${d.influencerName} has requested a payout of their confirmed commission earnings.`)}
    ${table([
      ['Name',           d.influencerName],
      ['Email',          d.influencerEmail],
      ['Amount',         `₦${d.confirmedAmount.toLocaleString('en-NG')}`],
      ['Bank',           d.bankName],
      ['Account Number', d.bankAccountNumber],
      ['Account Name',   d.bankAccountName],
    ])}
    ${divider}
    ${btn('View Influencer', `${BASE_URL}/admin/influencers`)}
  `);
}

function adminCustomDomainRequestHtml(d: { storeName: string; vendorEmail: string; domain: string; requestType?: string }) {
  const isSpecial = d.requestType === 'special';
  const typeNote = isSpecial
    ? `<div style="background:#FEF9C3;border:1px solid #FDE68A;padding:12px 16px;margin:16px 0;font-size:13px;color:#92400E;">⚠️ <strong>Special request</strong> — this vendor is requesting a <strong>.com / .ng</strong> domain. This requires manual review and approval before purchasing.</div>`
    : `<div style="background:#ECFDF5;border:1px solid #A7F3D0;padding:12px 16px;margin:16px 0;font-size:13px;color:#065F46;">✓ <strong>Standard request</strong> — <strong>.store / .shop</strong> domain included with Premium plan.</div>`;
  return layout('Custom Domain Request', `
    ${heading('New Custom Domain Request')}
    ${para('A Premium vendor has requested a custom domain for their store.')}
    ${typeNote}
    ${table([
      ['Store',   d.storeName],
      ['Email',   d.vendorEmail],
      ['Domain',  d.domain],
      ['Type',    isSpecial ? 'Special (.com/.ng) — requires approval' : 'Standard (.store/.shop) — included'],
    ])}
    ${divider}
    ${btn('Manage Domain Requests', `${BASE_URL}/admin/domains`)}
  `);
}

function vendorDomainActiveHtml(d: { vendorEmail: string; storeName: string; domain: string }) {
  return layout('Your Custom Domain is Live', `
    ${heading('Your domain is live!')}
    ${para(`Great news! Your custom domain for <strong>${d.storeName}</strong> is now active. Customers can visit your store directly at:`)}
    <p style="font-size:18px;font-family:monospace;font-weight:700;color:#0A0A0A;background:#F5F5F5;padding:14px 20px;border:1px solid #E5E5E5;margin:16px 0;">${d.domain}</p>
    ${para('Your store now has its own branded address. Share it with your customers!', true)}
    ${divider}
    ${btn('Go to Your Store', `https://${d.domain}`)}
  `);
}

// ─── Email dispatcher ─────────────────────────────────────────────────────────

async function dispatch(type: string, data: Record<string, unknown>) {
  switch (type) {

    case 'order_confirmation':
      return resend.emails.send({
        from: FROM, to: data.customerEmail as string,
        subject: `Order Confirmed — ${(data as { storeName: string }).storeName}`,
        html: orderConfirmationHtml(data as Parameters<typeof orderConfirmationHtml>[0]),
      });

    case 'vendor_new_order':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `New Order — ${(data as { storeName: string }).storeName}`,
        html: vendorNewOrderHtml(data as Parameters<typeof vendorNewOrderHtml>[0]),
      });

    case 'order_status_update':
      return resend.emails.send({
        from: FROM, to: data.customerEmail as string,
        subject: `Order Update: ${String(data.status).replace('_', ' ')} — ${(data as { storeName: string }).storeName}`,
        html: orderStatusUpdateHtml(data as Parameters<typeof orderStatusUpdateHtml>[0]),
      });

    case 'vendor_bank_transfer_alert':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Payment Receipt Uploaded — ${(data as { storeName: string }).storeName}`,
        html: vendorBankTransferAlertHtml(data as Parameters<typeof vendorBankTransferAlertHtml>[0]),
      });

    case 'store_approved':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Your store "${(data as { storeName: string }).storeName}" is live on Kuxtoma!`,
        html: storeApprovedHtml(data as Parameters<typeof storeApprovedHtml>[0]),
      });

    case 'store_rejected':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Update on your Kuxtoma application`,
        html: storeRejectedHtml(data as Parameters<typeof storeRejectedHtml>[0]),
      });

    case 'store_suspended':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Your Kuxtoma store has been suspended`,
        html: storeSuspendedHtml(data as Parameters<typeof storeSuspendedHtml>[0]),
      });

    case 'vendor_low_stock':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Low Stock: ${(data as { productName: string }).productName} — ${(data as { storeName: string }).storeName}`,
        html: vendorLowStockHtml(data as Parameters<typeof vendorLowStockHtml>[0]),
      });

    case 'admin_new_vendor':
      return resend.emails.send({
        from: FROM, to: ADMIN,
        subject: `New vendor application: ${(data as { storeName: string }).storeName}`,
        html: adminNewVendorHtml(data as Parameters<typeof adminNewVendorHtml>[0]),
      });

    case 'admin_plan_upgrade':
      return resend.emails.send({
        from: FROM, to: ADMIN,
        subject: `Plan upgrade request from ${(data as { storeName: string }).storeName}`,
        html: adminPlanUpgradeHtml(data as Parameters<typeof adminPlanUpgradeHtml>[0]),
      });

    case 'vendor_plan_approved':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Your ${(data as { planName: string }).planName} plan is now active!`,
        html: vendorPlanApprovedHtml(data as Parameters<typeof vendorPlanApprovedHtml>[0]),
      });

    case 'vendor_plan_rejected':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Update on your plan upgrade request`,
        html: vendorPlanRejectedHtml(data as Parameters<typeof vendorPlanRejectedHtml>[0]),
      });

    case 'vendor_return_request':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Return Request — Order #${String(data.orderId).slice(0, 12)} in ${data.storeName}`,
        html: vendorReturnRequestHtml(data as Parameters<typeof vendorReturnRequestHtml>[0]),
      });

    case 'admin_new_influencer':
      return resend.emails.send({
        from: FROM, to: ADMIN,
        subject: `New influencer signup: ${(data as { influencerName: string }).influencerName}`,
        html: adminNewInfluencerHtml(data as Parameters<typeof adminNewInfluencerHtml>[0]),
      });

    case 'influencer_welcome':
      return resend.emails.send({
        from: FROM, to: data.influencerEmail as string,
        subject: `Welcome to the Kuxtoma Partner Programme, ${(data as { influencerName: string }).influencerName}!`,
        html: influencerWelcomeHtml(data as Parameters<typeof influencerWelcomeHtml>[0]),
      });

    case 'influencer_payout_request':
      return resend.emails.send({
        from: FROM, to: ADMIN,
        subject: `Payout request: ${(data as { influencerName: string }).influencerName} — ₦${Number((data as { confirmedAmount: number }).confirmedAmount).toLocaleString('en-NG')}`,
        html: influencerPayoutRequestHtml(data as Parameters<typeof influencerPayoutRequestHtml>[0]),
      });

    case 'admin_custom_domain_request':
      return resend.emails.send({
        from: FROM, to: ADMIN,
        subject: `Custom domain request: ${(data as { domain: string }).domain} — ${(data as { storeName: string }).storeName}`,
        html: adminCustomDomainRequestHtml(data as Parameters<typeof adminCustomDomainRequestHtml>[0]),
      });

    case 'vendor_domain_active':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Your domain ${(data as { domain: string }).domain} is now live!`,
        html: vendorDomainActiveHtml(data as Parameters<typeof vendorDomainActiveHtml>[0]),
      });

    default:
      throw new Error(`Unknown email type: ${type}`);
  }
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ error: 'Email not configured' }, { status: 503 });
  }
  // Initialise on first request so the env var is guaranteed to be loaded
  if (!resend) resend = new Resend(process.env.RESEND_API_KEY);
  try {
    const { type, data } = await req.json();
    if (!type || !data) return NextResponse.json({ error: 'Missing type or data' }, { status: 400 });
    await dispatch(type, data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[email]', err);
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
  }
}
