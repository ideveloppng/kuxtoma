import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getClientIp } from '@/lib/api-auth';
import { getAlertEmail } from '@/lib/alertEmail';
import { allowProtectedEmail, escapeForHtml } from '@/lib/emailAccess';
import { getAdminDb } from '../../../../config/firebase-admin';
import { rateLimit } from '@/lib/rate-limit';
import { toWhatsAppNumber } from '@/lib/whatsapp';

let resend: Resend;

const FROM     = process.env.RESEND_FROM_EMAIL ?? 'Kuxtoma <onboarding@resend.dev>';
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://kuxtoma.com';

// ─── Currency helper ──────────────────────────────────────────────────────────

function fmt(n: number) {
  return `₦${n.toLocaleString('en-NG')}`;
}

// ─── Base HTML layout ─────────────────────────────────────────────────────────

function layout(title: string, content: string, footerLinks?: { label: string; href: string }[]) {
  const defaultLinks = [
    { label: 'Visit Kuxtoma', href: BASE_URL },
    { label: 'Contact Support', href: `${BASE_URL}/contact` },
    { label: 'Vendor Dashboard', href: `${BASE_URL}/vendor` },
  ];
  const links = footerLinks ?? defaultLinks;
  const linkHtml = links
    .map((l) => `<a href="${l.href}" style="color:#9999AA;text-decoration:underline;">${l.label}</a>`)
    .join(' &nbsp;&middot;&nbsp; ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#EFEFEF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#EFEFEF;">
<tr><td align="center" style="padding:32px 16px;">

  <table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#ffffff;border:1px solid #DEDEDE;border-radius:2px;overflow:hidden;">

    <!-- Accent strip -->
    <tr><td style="height:4px;background:linear-gradient(90deg,#6B6CF4 0%,#9B9CF9 100%);font-size:0;">&nbsp;</td></tr>

    <!-- Header -->
    <tr>
      <td style="background:#0A0A0A;padding:20px 32px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td>
              <img src="${BASE_URL}/logo-white.png" alt="KUXTOMA" height="28"
                style="display:block;height:28px;width:auto;max-width:180px;border:0;" />
            </td>
            <td align="right">
              <img src="${BASE_URL}/icon-white.png" alt="" height="28"
                style="display:block;height:28px;width:auto;opacity:0.25;border:0;" />
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Body -->
    <tr>
      <td style="padding:36px 32px 28px;">
        ${content}
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="background:#F7F7F7;border-top:1px solid #E5E5E5;padding:20px 32px;">
        <p style="margin:0 0 8px;font-size:11px;color:#9999AA;line-height:1.7;">
          ${linkHtml}
        </p>
        <p style="margin:0;font-size:11px;color:#BBBBBB;line-height:1.6;">
          &copy; ${new Date().getFullYear()} Kuxtoma &mdash; Africa&rsquo;s multi-vendor e-commerce platform.
          This is an automated message; please do not reply to this email.
        </p>
      </td>
    </tr>

  </table>

</td></tr>
</table>
</body>
</html>`;
}

// ─── Shared UI helpers ────────────────────────────────────────────────────────

const divider = `<div style="border-top:1px solid #EBEBEB;margin:24px 0;"></div>`;

function heading(text: string) {
  return `<h1 style="font-size:22px;font-weight:700;color:#0A0A0A;margin:0 0 6px;letter-spacing:-0.5px;line-height:1.3;">${text}</h1>`;
}

function subheading(text: string) {
  return `<p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:#6B6CF4;margin:0 0 14px;">${text}</p>`;
}

function para(text: string, muted = false) {
  return `<p style="font-size:14px;color:${muted ? '#737373' : '#3A3A3A'};margin:0 0 12px;line-height:1.7;">${text}</p>`;
}

function labelRow(k: string, v: string) {
  return `<tr>
    <td style="padding:9px 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#888888;width:150px;vertical-align:top;border-bottom:1px solid #F0F0F0;">${k}</td>
    <td style="padding:9px 0 9px 12px;font-size:13px;color:#0A0A0A;font-weight:600;vertical-align:top;border-bottom:1px solid #F0F0F0;">${v}</td>
  </tr>`;
}

function table(rows: [string, string][]) {
  return `<table style="width:100%;border-collapse:collapse;margin:16px 0;">${rows.map(([k, v]) => labelRow(k, v)).join('')}</table>`;
}

function btn(text: string, href: string, variant: 'primary' | 'accent' = 'primary') {
  const bg = variant === 'accent' ? '#6B6CF4' : '#0A0A0A';
  return `<a href="${href}" style="display:inline-block;background:${bg};color:#ffffff;text-decoration:none;padding:13px 28px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;margin:16px 0;border-radius:2px;">${text}</a>`;
}

function infoBox(text: string, type: 'info' | 'warning' | 'success' | 'error' = 'info') {
  const styles: Record<string, { bg: string; border: string; text: string; icon: string }> = {
    info:    { bg: '#F0F0FF', border: '#C7C7FB', text: '#3A3A8C', icon: 'ℹ️' },
    warning: { bg: '#FFFBEB', border: '#FCD34D', text: '#92400E', icon: '⚠️' },
    success: { bg: '#F0FDF4', border: '#86EFAC', text: '#166534', icon: '✅' },
    error:   { bg: '#FFF1F2', border: '#FECDD3', text: '#9F1239', icon: '❌' },
  };
  const s = styles[type];
  return `<div style="background:${s.bg};border:1px solid ${s.border};border-radius:2px;padding:14px 18px;margin:16px 0;font-size:13px;color:${s.text};line-height:1.6;">${s.icon} ${text}</div>`;
}

function steps(items: string[]) {
  return `<table style="width:100%;border-collapse:collapse;margin:16px 0;">
    ${items.map((item, i) => `
    <tr>
      <td style="vertical-align:top;padding:8px 12px 8px 0;width:28px;">
        <div style="width:24px;height:24px;background:#6B6CF4;border-radius:50%;text-align:center;line-height:24px;font-size:11px;font-weight:700;color:#ffffff;">${i + 1}</div>
      </td>
      <td style="vertical-align:middle;padding:8px 0;font-size:13px;color:#3A3A3A;line-height:1.6;">${item}</td>
    </tr>`).join('')}
  </table>`;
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
      <td style="padding:10px 0;font-size:13px;color:#0A0A0A;border-bottom:1px solid #F0F0F0;">${i.name}</td>
      <td style="padding:10px 0;font-size:13px;color:#737373;text-align:center;border-bottom:1px solid #F0F0F0;">×${i.qty}</td>
      <td style="padding:10px 0;font-size:13px;color:#0A0A0A;font-weight:600;text-align:right;border-bottom:1px solid #F0F0F0;">${fmt(i.price * i.qty)}</td>
    </tr>`
  ).join('');

  const bankSection = d.paymentMethod === 'bank_transfer' && d.bankName ? `
    ${divider}
    ${subheading('Bank Transfer Instructions')}
    <div style="background:#F7F7FF;border:1px solid #C7C7FB;border-radius:2px;padding:18px 20px;margin:0 0 16px;">
      ${table([
        ['Bank', d.bankName!],
        ['Account Number', d.bankAccount!],
        ['Account Name', d.bankAccountName!],
        ['Amount Due', fmt(d.total)],
        ['Reference', `ORD-${d.orderId.slice(0, 8).toUpperCase()}`],
      ])}
      <p style="font-size:12px;color:#3A3A8C;margin:8px 0 0;line-height:1.6;">
        Use your <strong>Order Reference</strong> as the payment description. Once payment is received and verified by the store, your order will be processed.
      </p>
    </div>` : '';

  return layout('Order Confirmation', `
    ${heading('Order Confirmed!')}
    ${para(`Hi <strong>${d.customerName}</strong>, your order has been successfully placed with <strong>${d.storeName}</strong>. We&rsquo;ve notified the store and they will begin processing it soon.`)}
    ${table([
      ['Order ID', `#${d.orderId.slice(0, 12).toUpperCase()}`],
      ['Store', d.storeName],
      ['Payment', d.paymentMethod === 'bank_transfer' ? 'Bank Transfer' : 'Online Payment'],
    ])}
    ${divider}
    ${subheading('Order Summary')}
    <table style="width:100%;border-collapse:collapse;">
      <thead>
        <tr>
          <th style="text-align:left;font-size:11px;color:#888888;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:0 0 10px;border-bottom:2px solid #0A0A0A;">Item</th>
          <th style="text-align:center;font-size:11px;color:#888888;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:0 0 10px;border-bottom:2px solid #0A0A0A;">Qty</th>
          <th style="text-align:right;font-size:11px;color:#888888;font-weight:700;text-transform:uppercase;letter-spacing:1px;padding:0 0 10px;border-bottom:2px solid #0A0A0A;">Total</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-top:10px;">
      <tr><td style="padding:5px 0;font-size:13px;color:#737373;">Subtotal</td><td style="text-align:right;font-size:13px;color:#737373;">${fmt(d.subtotal)}</td></tr>
      <tr><td style="padding:5px 0;font-size:13px;color:#737373;">Delivery fee</td><td style="text-align:right;font-size:13px;color:#737373;">${fmt(d.shippingFee)}</td></tr>
      <tr style="border-top:2px solid #0A0A0A;">
        <td style="padding:10px 0;font-size:15px;font-weight:700;color:#0A0A0A;">Total</td>
        <td style="text-align:right;font-size:15px;font-weight:700;color:#0A0A0A;">${fmt(d.total)}</td>
      </tr>
    </table>
    ${bankSection}
    ${divider}
    ${subheading('What Happens Next?')}
    ${d.paymentMethod === 'bank_transfer'
      ? steps([
          'Make your bank transfer using the details above.',
          'Upload your payment receipt on the order tracking page.',
          'The store verifies your payment and begins processing your order.',
          'You&rsquo;ll receive a status update by email at every step.',
        ])
      : steps([
          'Your payment has been received.',
          'The store is preparing your order.',
          'You&rsquo;ll receive a shipping notification once your order is on its way.',
        ])
    }
    ${btn('Track Your Order', `${BASE_URL}/store/${d.storeSlug}/track?orderId=${d.orderId}`)}
  `);
}

function vendorNewOrderHtml(d: {
  vendorName: string; storeName: string; orderId: string;
  customerName: string; customerEmail?: string; total: number;
  items: { name: string; qty: number; price: number }[];
  paymentMethod: string;
  shippingAddress?: { address: string; city: string; state: string };
}) {
  const itemList = d.items.map((i) => `<strong>${i.name}</strong> ×${i.qty} — ${fmt(i.price * i.qty)}`).join('<br>');
  const addressSection = d.shippingAddress
    ? `<div style="background:#F7F7F7;border:1px solid #E5E5E5;border-radius:2px;padding:14px 18px;margin:16px 0;font-size:13px;color:#3A3A3A;line-height:1.8;">
        <strong style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#888888;">Ship To</strong><br>
        ${d.shippingAddress.address}<br>${d.shippingAddress.city}, ${d.shippingAddress.state}
       </div>` : '';

  return layout('New Order Received', `
    ${heading('New Order!')}
    ${para(`Hi <strong>${d.vendorName}</strong>, you have a new order in <strong>${d.storeName}</strong>. Please review and begin processing.`)}
    ${table([
      ['Order ID', `#${d.orderId.slice(0, 12).toUpperCase()}`],
      ['Customer', d.customerName + (d.customerEmail ? ` (${d.customerEmail})` : '')],
      ['Items', itemList],
      ['Order Total', fmt(d.total)],
      ['Payment Method', d.paymentMethod === 'bank_transfer' ? 'Bank Transfer (awaiting upload)' : 'Online — Paid'],
    ])}
    ${addressSection}
    ${d.paymentMethod === 'bank_transfer'
      ? infoBox('<strong>Bank transfer order:</strong> The customer will upload a payment receipt. Please verify the transfer in your bank account before shipping. Do not ship before confirming payment.', 'warning')
      : infoBox('Payment has been confirmed online. You can begin preparing this order immediately.', 'success')
    }
    ${divider}
    ${btn('View & Manage Order', `${BASE_URL}/vendor/orders`)}
  `, [
    { label: 'Vendor Dashboard', href: `${BASE_URL}/vendor` },
    { label: 'Manage Orders', href: `${BASE_URL}/vendor/orders` },
    { label: 'Contact Support', href: `${BASE_URL}/contact` },
  ]);
}

function orderStatusUpdateHtml(d: {
  customerName: string; storeName: string; storeSlug: string;
  orderId: string; status: string; total: number;
  fulfillmentType?: 'delivery' | 'pickup'; // set for restaurant orders
}) {
  const statusConfig: Record<string, { label: string; message: string; tip?: string; type: 'success' | 'info' | 'warning' }> = {
    paid: {
      label: 'Payment Confirmed',
      message: 'Your payment has been verified. The store is now preparing your order.',
      type: 'success',
    },
    processing: {
      label: 'Order is Being Processed',
      message: 'Great news! The store is actively preparing your items for dispatch.',
      tip: 'You&rsquo;ll receive another update when your order is shipped.',
      type: 'info',
    },
    shipped: {
      label: 'Your Order Has Been Shipped',
      message: 'Your order is on its way! The store has dispatched your items.',
      tip: 'Please allow some time for delivery based on your location. You&rsquo;ll be notified once it arrives.',
      type: 'info',
    },
    delivered: {
      label: 'Order Delivered',
      message: 'Your order has been marked as delivered. We hope you love your purchase!',
      tip: 'Had a great experience? Leave a review for this product — it helps other buyers and supports the store.',
      type: 'success',
    },
    cancelled: {
      label: 'Order Cancelled',
      message: 'Your order has been cancelled.',
      tip: 'If you didn&rsquo;t request this cancellation or were charged, please contact the store or our support team.',
      type: 'warning',
    },
  };
  const pickup = d.fulfillmentType === 'pickup';
  const foodConfig: Record<string, { label: string; message: string; tip?: string; type: 'success' | 'info' | 'warning' }> = {
    paid: { label: 'Order Received', message: 'Your order has been received and confirmed by the restaurant.', type: 'success' },
    processing: { label: 'Your Order Is Being Prepared', message: 'The kitchen is preparing your food now.', type: 'info' },
    ready: {
      label: pickup ? 'Ready for Pickup' : 'Your Order Is Ready',
      message: pickup ? 'Your order is ready. Come collect it whenever you&rsquo;re ready!' : 'Your order is ready and will be on its way shortly.',
      type: 'success',
    },
    shipped: { label: 'Out for Delivery', message: 'Your order is on its way to you.', type: 'info' },
    delivered: {
      label: pickup ? 'Order Collected' : 'Order Delivered',
      message: pickup ? 'Thanks for collecting your order. Enjoy your meal!' : 'Your order has been delivered. Enjoy your meal!',
      type: 'success',
    },
  };
  const cfg = (d.fulfillmentType ? foodConfig[d.status] : undefined)
    ?? statusConfig[d.status]
    ?? { label: d.status.replace(/_/g, ' '), message: 'Your order has been updated.', type: 'info' as const };

  return layout(`Order Update: ${cfg.label}`, `
    ${heading(cfg.label)}
    ${para(`Hi <strong>${d.customerName}</strong>, here&rsquo;s an update on your order from <strong>${d.storeName}</strong>.`)}
    ${table([
      ['Order ID', `#${d.orderId.slice(0, 12).toUpperCase()}`],
      ['Status', cfg.label],
      ['Order Total', fmt(d.total)],
    ])}
    ${infoBox(cfg.message + (cfg.tip ? ` ${cfg.tip}` : ''), cfg.type)}
    ${divider}
    ${btn('View Order Details', `${BASE_URL}/store/${d.storeSlug}/account?tab=orders`)}
  `);
}

function vendorBankTransferAlertHtml(d: {
  vendorName: string; storeName: string; orderId: string;
  customerName: string; total: number; receiptUrl?: string;
}) {
  return layout('Bank Transfer Receipt Uploaded', `
    ${heading('Payment Receipt Submitted')}
    ${para(`Hi <strong>${d.vendorName}</strong>, a customer has submitted a bank transfer receipt for an order in <strong>${d.storeName}</strong>.`)}
    ${table([
      ['Order ID',  `#${d.orderId.slice(0, 12).toUpperCase()}`],
      ['Customer',  d.customerName],
      ['Amount',    fmt(d.total)],
      ['Receipt',   d.receiptUrl ? 'Uploaded (view in dashboard)' : 'Not yet uploaded'],
    ])}
    ${infoBox('<strong>Action required:</strong> Log in to your vendor dashboard to view the receipt and verify the payment in your bank account before processing the order.', 'warning')}
    ${divider}
    ${subheading('Verification Checklist')}
    ${steps([
      'Open your bank app or internet banking.',
      'Confirm a transfer of <strong>' + fmt(d.total) + '</strong> was received with the correct order reference.',
      'If confirmed, approve the order in your vendor dashboard.',
      'If the payment does not match, reject it and contact the customer.',
    ])}
    ${btn('Review Order', `${BASE_URL}/vendor/orders`)}
  `, [
    { label: 'Vendor Dashboard', href: `${BASE_URL}/vendor` },
    { label: 'Manage Orders', href: `${BASE_URL}/vendor/orders` },
    { label: 'Contact Support', href: `${BASE_URL}/contact` },
  ]);
}

function storeApprovedHtml(d: { vendorName: string; storeName: string; storeSlug: string }) {
  return layout('Your Store is Approved', `
    ${heading('Congratulations — Your Store is Live!')}
    ${para(`Hi <strong>${d.vendorName}</strong>, your store <strong>${d.storeName}</strong> has been reviewed and approved. You can now start selling on Kuxtoma.`)}
    <div style="background:#F7F7FF;border:1px solid #C7C7FB;border-radius:2px;padding:14px 18px;margin:16px 0;">
      <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#6B6CF4;margin:0 0 6px;">Your Store URL</p>
      <p style="font-size:14px;font-family:monospace;color:#0A0A0A;margin:0;word-break:break-all;">${BASE_URL}/store/${d.storeSlug}</p>
    </div>
    ${divider}
    ${subheading('Getting Started')}
    ${steps([
      '<strong>Add products</strong> — Go to your dashboard and add at least a few products with clear photos and descriptions.',
      '<strong>Set delivery zones</strong> — Configure your delivery areas and fees under Settings &rsaquo; Delivery.',
      '<strong>Enable payments</strong> — Set up bank transfer or connect a Paystack account to receive payments.',
      '<strong>Share your store</strong> — Copy your store link and share it on WhatsApp, Instagram, and other channels.',
      '<strong>Upgrade your plan</strong> — Unlock custom subdomains, custom domains, and more by upgrading.',
    ])}
    ${divider}
    ${btn('Go to Vendor Dashboard', `${BASE_URL}/vendor`)}
  `, [
    { label: 'Vendor Dashboard', href: `${BASE_URL}/vendor` },
    { label: 'Add Products', href: `${BASE_URL}/vendor/products` },
    { label: 'Contact Support', href: `${BASE_URL}/contact` },
  ]);
}

function storeRejectedHtml(d: { vendorName: string; storeName: string; reason?: string }) {
  return layout('Store Application Update', `
    ${heading('Application Not Approved')}
    ${para(`Hi <strong>${d.vendorName}</strong>, thank you for applying to sell on Kuxtoma. After reviewing your application for <strong>${d.storeName}</strong>, we&rsquo;re unable to approve it at this time.`)}
    ${d.reason
      ? `<div style="background:#F5F5F5;border-left:3px solid #6B6CF4;padding:14px 18px;margin:16px 0;font-size:13px;color:#3A3A3A;line-height:1.7;"><strong>Reason:</strong><br>${d.reason}</div>`
      : infoBox('No specific reason was provided. Common reasons include incomplete store information, invalid business details, or a category mismatch. Please contact support for clarification.', 'warning')
    }
    ${divider}
    ${subheading('What You Can Do')}
    ${steps([
      'Review the reason provided above and make the necessary corrections.',
      'Ensure your store name, description, and category are accurate and complete.',
      'Contact our support team for clarification if you believe this is an error.',
      'Reapply with updated information once you have addressed the concerns.',
    ])}
    ${btn('Contact Support', `${BASE_URL}/contact`)}
  `);
}

function storeSuspendedHtml(d: { vendorName: string; storeName: string }) {
  return layout('Store Suspended', `
    ${heading('Your Store Has Been Suspended')}
    ${para(`Hi <strong>${d.vendorName}</strong>, your store <strong>${d.storeName}</strong> has been temporarily suspended by the Kuxtoma team.`)}
    ${infoBox('<strong>What this means:</strong> Your store and all its products are currently hidden from customers. Ongoing orders may be affected. New orders cannot be placed.', 'error')}
    ${divider}
    ${subheading('Next Steps')}
    ${steps([
      'Contact our support team to understand the reason for the suspension.',
      'Address any policy violations or outstanding issues raised by the team.',
      'Once resolved, our team will reinstate your store promptly.',
    ])}
    ${para('We take these actions seriously to protect buyers and sellers on the platform. We appreciate your cooperation in resolving this quickly.', true)}
    ${btn('Contact Support', `${BASE_URL}/contact`)}
  `);
}

function vendorLowStockHtml(d: {
  vendorName: string; storeName: string; productName: string; stock: number;
}) {
  const urgency = d.stock <= 2 ? 'error' : 'warning';
  const urgencyMsg = d.stock <= 2
    ? `<strong>Critical:</strong> Only <strong>${d.stock} unit${d.stock !== 1 ? 's' : ''}</strong> remaining. Customers may not be able to order this product soon.`
    : `<strong>Heads up:</strong> Only <strong>${d.stock} unit${d.stock !== 1 ? 's' : ''}</strong> remaining. Consider restocking before you run out.`;

  return layout('Low Stock Alert', `
    ${heading('Low Stock Alert')}
    ${para(`Hi <strong>${d.vendorName}</strong>, a product in <strong>${d.storeName}</strong> is running low on stock.`)}
    ${table([
      ['Product', d.productName],
      ['Remaining Stock', `${d.stock} unit${d.stock !== 1 ? 's' : ''}`],
      ['Store', d.storeName],
    ])}
    ${infoBox(urgencyMsg, urgency)}
    ${para('Running out of stock means customers won&rsquo;t be able to add this product to their cart, causing you to miss potential sales.', true)}
    ${divider}
    ${btn('Restock Product', `${BASE_URL}/vendor/products`)}
  `, [
    { label: 'Manage Products', href: `${BASE_URL}/vendor/products` },
    { label: 'Vendor Dashboard', href: `${BASE_URL}/vendor` },
    { label: 'Contact Support', href: `${BASE_URL}/contact` },
  ]);
}

function adminNewVendorHtml(d: {
  storeName: string; vendorEmail: string; phone?: string; shopType?: string; category: string; slug?: string; live?: boolean;
}) {
  const title = d.live ? 'A New Shop Has Opened' : 'A New Shop Is Waiting';
  return layout(title, `
    ${heading(title)}
    ${para(d.live ? 'A new vendor has opened a shop on Kuxtoma. It is already live, so there is nothing to approve.' : 'A new vendor has set up a shop on Kuxtoma. It is not live until you approve it.')}
    ${table([
      ['Shop',     d.storeName],
      ['Type',     d.shopType || '-'],
      ['Category', d.category || '-'],
      ['Email',    d.vendorEmail || '-'],
      ['Phone',    d.phone || '-'],
    ])}
    ${infoBox(d.live ? 'Have a quick look at the name, category and products. If something is not right, you can suspend the shop from the Vendors page.' : 'Check that the name, category and contact details look right before you approve it.', 'info')}
    ${divider}
    ${d.live && d.slug ? btn('View the Shop', `${BASE_URL}/${encodeURIComponent(d.slug)}`) : btn('Review the Shop', `${BASE_URL}/admin/vendors`)}
  `, [
    { label: 'Admin Dashboard', href: `${BASE_URL}/admin` },
    { label: 'Vendors', href: `${BASE_URL}/admin/vendors` },
  ]);
}

function adminPlanUpgradeHtml(d: {
  storeName: string; vendorEmail: string;
  currentPlan: string; requestedPlan: string; amount: string; alreadyActive?: boolean;
}) {
  return layout('Plan Upgrade Request', `
    ${heading(d.alreadyActive ? 'Plan Upgraded' : 'New Plan Upgrade Request')}
    ${para(d.alreadyActive ? 'A vendor has upgraded their plan. It is already active, so there is nothing to approve.' : 'A vendor has submitted a plan upgrade request with proof of payment. Please review and approve or reject from the subscriptions panel.')}
    ${table([
      ['Store',            d.storeName],
      ['Email',            d.vendorEmail],
      ['Current Plan',     d.currentPlan],
      ['Requested Plan',   d.requestedPlan],
      ['Amount', d.amount],
    ])}
    ${d.alreadyActive ? '' : infoBox('Verify the payment proof against the expected plan amount before approving. The vendor&rsquo;s plan will be upgraded immediately upon approval.', 'warning')}
    ${divider}
    ${btn(d.alreadyActive ? 'View Subscriptions' : 'Review Request', `${BASE_URL}/admin/subscriptions`)}
  `, [
    { label: 'Admin Dashboard', href: `${BASE_URL}/admin` },
    { label: 'Subscriptions', href: `${BASE_URL}/admin/subscriptions` },
  ]);
}

function vendorPlanApprovedHtml(d: { vendorName: string; planName: string; storeName: string }) {
  const planFeatures: Record<string, string[]> = {
    starter: ['Basic store listing at /store/yourname', 'Add unlimited products', 'Receive orders via bank transfer or online payment'],
    growth:  ['Everything in Starter', 'Custom subdomain: yourstore.kuxtoma.com', 'Priority support', 'Advanced store analytics'],
    premium: ['Everything in Growth', 'Your own branded domain (e.g. yourstore.com)', 'White-label storefront experience', 'Dedicated onboarding support'],
  };
  const features = planFeatures[d.planName.toLowerCase()] ?? [];

  return layout('Plan Upgrade Approved', `
    ${heading('Plan Upgraded!')}
    ${para(`Hi <strong>${d.vendorName}</strong>, your upgrade request for <strong>${d.storeName}</strong> has been approved. You are now on the <strong>${d.planName}</strong> plan.`)}
    ${infoBox('Your new features are active immediately — no restart or action required.', 'success')}
    ${features.length > 0 ? `
      ${divider}
      ${subheading(`What&rsquo;s included in ${d.planName}`)}
      <ul style="margin:12px 0;padding:0 0 0 20px;">
        ${features.map((f) => `<li style="font-size:13px;color:#3A3A3A;margin:6px 0;line-height:1.6;">${f}</li>`).join('')}
      </ul>` : ''}
    ${divider}
    ${btn('Explore Your New Features', `${BASE_URL}/vendor/plan`)}
  `, [
    { label: 'Vendor Dashboard', href: `${BASE_URL}/vendor` },
    { label: 'Plan & Billing', href: `${BASE_URL}/vendor/plan` },
    { label: 'Contact Support', href: `${BASE_URL}/contact` },
  ]);
}

function vendorPlanRejectedHtml(d: { vendorName: string; planName: string; storeName: string; notes?: string }) {
  return layout('Plan Upgrade Update', `
    ${heading('Upgrade Request Not Approved')}
    ${para(`Hi <strong>${d.vendorName}</strong>, unfortunately we could not process your upgrade to the <strong>${d.planName}</strong> plan for <strong>${d.storeName}</strong> at this time.`)}
    ${d.notes
      ? `<div style="background:#F5F5F5;border-left:3px solid #6B6CF4;padding:14px 18px;margin:16px 0;font-size:13px;color:#3A3A3A;line-height:1.7;"><strong>Notes from our team:</strong><br>${d.notes}</div>`
      : infoBox('Common reasons include: incorrect payment amount, unreadable proof of payment, or payment made to the wrong account. Please contact support to clarify.', 'warning')
    }
    ${divider}
    ${subheading('What You Can Do')}
    ${steps([
      'Review the notes above and correct any issues with your payment.',
      'Ensure the payment receipt is clear and shows the correct amount.',
      'Resubmit your upgrade request from your vendor dashboard.',
      'Contact support if you need help verifying your payment.',
    ])}
    ${btn('Contact Support', `${BASE_URL}/contact`)}
  `);
}

function vendorReturnRequestHtml(d: {
  vendorName: string; storeName: string; orderId: string;
  customerName: string; customerEmail: string; customerWhatsapp?: string; reason: string;
}) {
  const contactRows: [string, string][] = [
    ['Order ID',  `#${d.orderId.slice(0, 12).toUpperCase()}`],
    ['Customer',  d.customerName],
    ['Email',     d.customerEmail],
  ];
  if (d.customerWhatsapp) contactRows.push(['WhatsApp', d.customerWhatsapp]);

  return layout('Return Request Received', `
    ${heading('Return Request')}
    ${para(`Hi <strong>${d.vendorName}</strong>, a customer has submitted a return request for an order in <strong>${d.storeName}</strong>. Please review and respond promptly.`)}
    ${table(contactRows)}
    ${subheading('Reason for Return')}
    <div style="background:#F5F5F5;border-left:3px solid #6B6CF4;padding:14px 18px;margin:0 0 16px;font-size:13px;color:#3A3A3A;line-height:1.7;">${d.reason}</div>
    ${divider}
    ${subheading('Resolution Options')}
    ${steps([
      '<strong>Accept the return</strong> — Provide instructions for the customer to return the item and arrange a refund.',
      '<strong>Offer a replacement</strong> — If the item was damaged or incorrect, offer to send a replacement.',
      '<strong>Negotiate</strong> — Discuss a partial refund or store credit if appropriate.',
      '<strong>Reject the return</strong> — If the return does not meet your policy, explain your decision clearly to the customer.',
    ])}
    ${d.customerWhatsapp ? `<p style="font-size:13px;margin:12px 0 16px;"><a href="https://wa.me/${toWhatsAppNumber(d.customerWhatsapp)}" style="background:#25D366;color:#ffffff;text-decoration:none;padding:10px 20px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;border-radius:2px;display:inline-block;">Chat on WhatsApp</a></p>` : ''}
    ${btn('View Return in Dashboard', `${BASE_URL}/vendor/returns`)}
  `, [
    { label: 'Vendor Dashboard', href: `${BASE_URL}/vendor` },
    { label: 'Manage Returns', href: `${BASE_URL}/vendor/returns` },
    { label: 'Contact Support', href: `${BASE_URL}/contact` },
  ]);
}

function adminNewInfluencerHtml(d: { influencerName: string; influencerEmail: string; referralCode: string }) {
  return layout('New Influencer Sign-Up', `
    ${heading('New Influencer Partner')}
    ${para('A new influencer has signed up to join the Kuxtoma Partner Programme. Review their profile and ensure their account is correctly set up.')}
    ${table([
      ['Name',          d.influencerName],
      ['Email',         d.influencerEmail],
      ['Referral Code', d.referralCode],
    ])}
    ${infoBox('The influencer&rsquo;s referral link is now active. They can start sharing it with potential vendors immediately. Commissions are tracked automatically when vendors subscribe through their code.', 'info')}
    ${divider}
    ${btn('View in Admin Panel', `${BASE_URL}/admin/influencers`)}
  `, [
    { label: 'Admin Dashboard', href: `${BASE_URL}/admin` },
    { label: 'Influencer Management', href: `${BASE_URL}/admin/influencers` },
  ]);
}

function influencerWelcomeHtml(d: { influencerName: string; referralCode: string }) {
  const referralLink = `${BASE_URL}/vendor/register?ref=${d.referralCode}`;
  return layout('Welcome to the Kuxtoma Partner Programme', `
    ${heading("You're in — Welcome to the Partner Programme!")}
    ${para(`Hi <strong>${d.influencerName}</strong>, your Kuxtoma Partner account is now live. Start sharing your unique referral link and earn a commission every time a vendor you refer subscribes to a paid plan.`)}
    ${divider}
    <table style="width:100%;border-collapse:collapse;">
      <tr>
        <td style="padding-right:12px;width:50%;vertical-align:top;">
          <div style="background:#F7F7FF;border:1px solid #C7C7FB;border-radius:2px;padding:16px 18px;">
            <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#6B6CF4;margin:0 0 8px;">Your Referral Code</p>
            <p style="font-size:26px;font-family:monospace;font-weight:700;color:#0A0A0A;letter-spacing:5px;margin:0;">${d.referralCode}</p>
          </div>
        </td>
        <td style="vertical-align:top;">
          <div style="background:#F7F7F7;border:1px solid #E5E5E5;border-radius:2px;padding:16px 18px;">
            <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#888888;margin:0 0 8px;">Commission Rate</p>
            <p style="font-size:26px;font-weight:700;color:#0A0A0A;margin:0;">30%</p>
            <p style="font-size:11px;color:#737373;margin:4px 0 0;">of vendor subscription payments</p>
          </div>
        </td>
      </tr>
    </table>
    <div style="margin:16px 0;background:#F5F5F5;border:1px solid #E5E5E5;border-radius:2px;padding:14px 18px;">
      <p style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#888888;margin:0 0 6px;">Your Vendor Sign-Up Link</p>
      <p style="font-size:12px;font-family:monospace;color:#0A0A0A;word-break:break-all;margin:0;">${referralLink}</p>
    </div>
    ${divider}
    ${subheading('How It Works')}
    ${steps([
      '<strong>Share your link or code</strong> with potential vendors — post it on social media, WhatsApp, or send it directly.',
      '<strong>Vendor signs up</strong> using your referral link and creates a store on Kuxtoma.',
      '<strong>Vendor subscribes</strong> to a paid plan — you instantly earn 30% commission.',
      '<strong>Commission is confirmed</strong> after a short hold period (usually 14 days).',
      '<strong>You get paid</strong> — request your payout directly to your bank account from your dashboard.',
    ])}
    ${divider}
    ${btn('Go to Your Partner Dashboard', `${BASE_URL}/influencer`)}
  `, [
    { label: 'Partner Dashboard', href: `${BASE_URL}/influencer` },
    { label: 'Contact Support', href: `${BASE_URL}/contact` },
  ]);
}

function influencerPayoutRequestHtml(d: {
  influencerName: string; influencerEmail: string;
  confirmedAmount: number; bankName: string;
  bankAccountNumber: string; bankAccountName: string;
}) {
  return layout('Influencer Payout Request', `
    ${heading('Payout Request')}
    ${para(`An influencer has requested a payout of their confirmed commission earnings. Please process this payment within 3&ndash;5 business days.`)}
    ${table([
      ['Name',           d.influencerName],
      ['Email',          d.influencerEmail],
      ['Payout Amount',  fmt(d.confirmedAmount)],
      ['Bank',           d.bankName],
      ['Account Number', d.bankAccountNumber],
      ['Account Name',   d.bankAccountName],
    ])}
    ${infoBox('<strong>Action required:</strong> Transfer the amount above to the bank account provided. Once paid, mark the payout as completed in the admin panel.', 'warning')}
    ${divider}
    ${btn('View Influencer Profile', `${BASE_URL}/admin/influencers`)}
  `, [
    { label: 'Admin Dashboard', href: `${BASE_URL}/admin` },
    { label: 'Influencer Management', href: `${BASE_URL}/admin/influencers` },
  ]);
}

function adminCustomDomainRequestHtml(d: { storeName: string; vendorEmail: string; domain: string; requestType?: string }) {
  const isSpecial = d.requestType === 'special';

  return layout('Custom Domain Request', `
    ${heading('New Custom Domain Request')}
    ${para('A Premium plan vendor has requested a custom domain for their store. Please review and take action from the Admin Domains panel.')}
    ${table([
      ['Store',         d.storeName],
      ['Vendor Email',  d.vendorEmail],
      ['Domain',        d.domain],
      ['Request Type',  isSpecial ? 'Special (.com / .ng) — requires manual review' : 'Standard (.store / .shop) — included with Premium'],
    ])}
    ${isSpecial
      ? infoBox('<strong>Special request:</strong> This vendor is requesting a <strong>.com or .ng</strong> domain, which is <em>not</em> included in the standard Premium plan. Review and confirm with the vendor whether additional costs apply before purchasing.', 'warning')
      : infoBox('<strong>Standard request:</strong> The requested <strong>.store / .shop</strong> domain is included with the vendor&rsquo;s Premium plan at no extra cost. You can proceed to purchase and activate it.', 'success')
    }
    ${divider}
    ${subheading('Action Steps')}
    ${steps([
      `Check domain availability for <strong>${d.domain}</strong> via your registrar (the system pre-verified this but confirm before purchasing).`,
      isSpecial ? 'Contact the vendor to discuss any additional cost before purchasing.' : 'Purchase the domain on behalf of the vendor.',
      'Once purchased, click <strong>Activate</strong> in the Admin Domains panel — this registers it with Vercel automatically.',
      'The vendor will receive an email notification once the domain is live.',
    ])}
    ${btn('Go to Admin Domains', `${BASE_URL}/admin/domains`)}
  `, [
    { label: 'Admin Dashboard', href: `${BASE_URL}/admin` },
    { label: 'Domain Management', href: `${BASE_URL}/admin/domains` },
  ]);
}

function vendorDomainActiveHtml(d: { vendorEmail: string; storeName: string; domain: string }) {
  return layout('Your Custom Domain is Live', `
    ${heading('Your Domain is Live!')}
    ${para(`Great news! Your custom domain for <strong>${d.storeName}</strong> has been fully set up and is now live on the internet. Customers can visit your store directly at:`)}
    <div style="background:#F7F7FF;border:1px solid #C7C7FB;border-radius:2px;padding:18px 20px;margin:20px 0;text-align:center;">
      <a href="https://${d.domain}" style="font-size:20px;font-family:monospace;font-weight:700;color:#0A0A0A;text-decoration:none;">${d.domain}</a>
    </div>
    ${infoBox('Your store now has a fully branded address. The previous Kuxtoma URL will continue to work and redirect to your new domain automatically.', 'success')}
    ${divider}
    ${subheading('What to Do Next')}
    ${steps([
      '<strong>Visit your domain</strong> to confirm everything looks correct.',
      '<strong>Update your Instagram / TikTok bio</strong> with your new domain link.',
      '<strong>Share on WhatsApp Status</strong> — tell your customers about your new address.',
      '<strong>Update any printed materials</strong> (flyers, cards, packaging) with the new URL when you next reprint.',
    ])}
    ${btn('Visit Your Store', `https://${d.domain}`)}
  `, [
    { label: 'Vendor Dashboard', href: `${BASE_URL}/vendor` },
    { label: 'Store Settings', href: `${BASE_URL}/vendor/settings/url` },
    { label: 'Contact Support', href: `${BASE_URL}/contact` },
  ]);
}

// ─── Email dispatcher ─────────────────────────────────────────────────────────

async function dispatch(type: string, data: Record<string, unknown>) {
  const safe = escapeForHtml(data);
  switch (type) {

    case 'order_confirmation':
      return resend.emails.send({
        from: FROM, to: data.customerEmail as string,
        subject: `Order Confirmed — ${(data as { storeName: string }).storeName}`,
        html: orderConfirmationHtml(safe as Parameters<typeof orderConfirmationHtml>[0]),
      });

    case 'vendor_new_order':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `New Order — ${(data as { storeName: string }).storeName}`,
        html: vendorNewOrderHtml(safe as Parameters<typeof vendorNewOrderHtml>[0]),
      });

    case 'order_status_update':
      return resend.emails.send({
        from: FROM, to: data.customerEmail as string,
        subject: `Order Update: ${String(data.status).replace(/_/g, ' ')} — ${(data as { storeName: string }).storeName}`,
        html: orderStatusUpdateHtml(safe as Parameters<typeof orderStatusUpdateHtml>[0]),
      });

    case 'vendor_bank_transfer_alert':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Payment Receipt Uploaded — ${(data as { storeName: string }).storeName}`,
        html: vendorBankTransferAlertHtml(safe as Parameters<typeof vendorBankTransferAlertHtml>[0]),
      });

    case 'store_approved':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Your store "${(data as { storeName: string }).storeName}" is live on Kuxtoma!`,
        html: storeApprovedHtml(safe as Parameters<typeof storeApprovedHtml>[0]),
      });

    case 'store_rejected':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Update on your Kuxtoma store application`,
        html: storeRejectedHtml(safe as Parameters<typeof storeRejectedHtml>[0]),
      });

    case 'store_suspended':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Important: Your Kuxtoma store has been suspended`,
        html: storeSuspendedHtml(safe as Parameters<typeof storeSuspendedHtml>[0]),
      });

    case 'vendor_low_stock':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Low Stock: ${(data as { productName: string }).productName} — ${(data as { storeName: string }).storeName}`,
        html: vendorLowStockHtml(safe as Parameters<typeof vendorLowStockHtml>[0]),
      });

    case 'admin_new_vendor':
      return resend.emails.send({
        from: FROM, to: await getAlertEmail(),
        subject: `${data.live ? 'New shop opened' : 'New shop waiting for approval'}: ${(data as { storeName: string }).storeName}`,
        html: adminNewVendorHtml(safe as Parameters<typeof adminNewVendorHtml>[0]),
      });

    case 'admin_plan_upgrade':
      return resend.emails.send({
        from: FROM, to: await getAlertEmail(),
        subject: `${data.alreadyActive ? 'Plan upgraded' : 'Plan upgrade request'}: ${(data as { storeName: string }).storeName}`,
        html: adminPlanUpgradeHtml(safe as Parameters<typeof adminPlanUpgradeHtml>[0]),
      });

    case 'vendor_plan_approved':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Your ${(data as { planName: string }).planName} plan is now active!`,
        html: vendorPlanApprovedHtml(safe as Parameters<typeof vendorPlanApprovedHtml>[0]),
      });

    case 'vendor_plan_rejected':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Update on your plan upgrade request`,
        html: vendorPlanRejectedHtml(safe as Parameters<typeof vendorPlanRejectedHtml>[0]),
      });

    case 'vendor_return_request':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Return Request — Order #${String(data.orderId).slice(0, 12)} in ${data.storeName}`,
        html: vendorReturnRequestHtml(safe as Parameters<typeof vendorReturnRequestHtml>[0]),
      });

    case 'admin_new_influencer':
      return resend.emails.send({
        from: FROM, to: await getAlertEmail(),
        subject: `New influencer signup: ${(data as { influencerName: string }).influencerName}`,
        html: adminNewInfluencerHtml(safe as Parameters<typeof adminNewInfluencerHtml>[0]),
      });

    case 'influencer_welcome':
      return resend.emails.send({
        from: FROM, to: data.influencerEmail as string,
        subject: `Welcome to the Kuxtoma Partner Programme, ${(data as { influencerName: string }).influencerName}!`,
        html: influencerWelcomeHtml(safe as Parameters<typeof influencerWelcomeHtml>[0]),
      });

    case 'influencer_payout_request':
      return resend.emails.send({
        from: FROM, to: await getAlertEmail(),
        subject: `Payout request: ${(data as { influencerName: string }).influencerName} — ${fmt(Number((data as { confirmedAmount: number }).confirmedAmount))}`,
        html: influencerPayoutRequestHtml(safe as Parameters<typeof influencerPayoutRequestHtml>[0]),
      });

    case 'admin_custom_domain_request':
      return resend.emails.send({
        from: FROM, to: await getAlertEmail(),
        subject: `Custom domain request: ${(data as { domain: string }).domain} — ${(data as { storeName: string }).storeName}`,
        html: adminCustomDomainRequestHtml(safe as Parameters<typeof adminCustomDomainRequestHtml>[0]),
      });

    case 'vendor_domain_active':
      return resend.emails.send({
        from: FROM, to: data.vendorEmail as string,
        subject: `Your domain ${(data as { domain: string }).domain} is now live!`,
        html: vendorDomainActiveHtml(safe as Parameters<typeof vendorDomainActiveHtml>[0]),
      });

    default:
      throw new Error(`Unknown email type: ${type}`);
  }
}

// ─── Security ─────────────────────────────────────────────────────────────────

// Emails with rules about who may send them; see lib/emailAccess.
const PRIVILEGED_TYPES = new Set([
  'store_approved',
  'store_rejected',
  'store_suspended',
  'admin_new_vendor',
  'admin_plan_upgrade',
  'admin_new_influencer',
  'vendor_plan_approved',
  'vendor_plan_rejected',
  'vendor_domain_active',
  'admin_custom_domain_request',
  'influencer_welcome',
  'vendor_bank_transfer_alert',
]);

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ error: 'Email not configured' }, { status: 503 });
  }

  // IP-based rate limit: 20 email sends per IP per minute
  const ip = getClientIp(req);
  if (!rateLimit(`email:ip:${ip}`, 20, 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  if (!resend) resend = new Resend(process.env.RESEND_API_KEY);
  try {
    const { type, data } = await req.json();
    if (!type || typeof type !== 'string' || !data || typeof data !== 'object') {
      return NextResponse.json({ error: 'Missing or invalid type or data' }, { status: 400 });
    }

    let content = data as Record<string, unknown>;
    let once: FirebaseFirestore.DocumentReference | null = null;
    if (PRIVILEGED_TYPES.has(type)) {
      const allowed = await allowProtectedEmail(req, type, content);
      if (!allowed) {
        console.error(`[email] Blocked "${type}" from IP ${ip}: not allowed to send it`);
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      content = allowed.data;
      if (allowed.once) {
        once = getAdminDb().collection('emailsSent').doc(allowed.once);
        try { await once.create({ type, sentAt: new Date() }); }
        catch {
          if ((await once.get()).exists) return NextResponse.json({ ok: true }); // already sent
          throw new Error('Could not record the email');
        }
      }
    }

    // Resend reports most failures in its answer rather than by throwing
    const failure = await dispatch(type, content).then((r) => r.error, (e) => e);
    if (failure) {
      await once?.delete();
      throw failure;
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[email]', err);
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
  }
}
