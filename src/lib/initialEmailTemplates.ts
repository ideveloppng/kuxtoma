import type { EmailTemplate } from './types';

type SeedTemplate = Omit<EmailTemplate, 'id' | 'createdAt' | 'updatedAt'>;

export const INITIAL_EMAIL_TEMPLATES: SeedTemplate[] = [
  {
    sortOrder: 1,
    name: 'Welcome: Complete Your Setup',
    segment: 'no_setup',
    subject: 'Your Kuxtoma store is waiting for you',
    body: `Hi {{first_name}},

Welcome to Kuxtoma — we're glad you're here.

You've registered, which means your store is reserved and ready. The only thing missing right now is you.

Setting up takes less than 10 minutes. Here's all you need to do to go live:

Step 1 — Name and describe your store
Give your store a name, write a short description of what you sell, and upload your logo or profile photo.

Step 2 — Add your first product
Upload a photo, set a price, and write a short description. One product is enough to get started — you can add more later.

Step 3 — Set up how you get paid
Add your bank details so you can receive payments when orders come in.

Step 4 — Share your store link
Your store will be live at {{store_url}}. Share it on WhatsApp Status, Instagram, anywhere your customers are.

That's genuinely it.

Continue setting up your store: {{dashboard_url}}

If you get stuck at any point, just reply to this email or message us on WhatsApp — we'll walk you through it personally.

Rooting for you,
The Kuxtoma Team

P.S. Chopkwik, one of our early vendors, processed ₦28,800 in their first week. Their store took about 8 minutes to set up.`,
  },

  {
    sortOrder: 2,
    name: 'Store Pending Approval',
    segment: 'pending_approval',
    subject: "We're reviewing your Kuxtoma store — here's what to do next",
    body: `Hi {{first_name}},

Good news — you've submitted your store for review and we're looking it over now. Approvals typically happen within 24 hours, and we'll notify you as soon as you're live.

While you wait, here are a few things you can set up inside your dashboard right now so you're ready to start selling the moment you're approved:

Add your products
The more products you have ready before approval, the faster you can start taking orders. Go to Products → Add Product in your dashboard.

Set up your payment details
Make sure your bank account details are saved so payments can go through the moment your first order comes in. Go to Settings → Payment.

Set up your delivery options
Let your customers know how you deliver — home delivery, pickup, or both. Go to Settings → Delivery.

Customise your store URL
Your store will live at {{store_url}}. Make sure it reflects your brand. Go to Settings → Store URL.

By the time approval comes through, your store will be fully ready to sell.

Any questions in the meantime — just reply here.

Talk soon,
The Kuxtoma Team`,
  },

  {
    sortOrder: 3,
    name: 'Approved: Add Your Products',
    segment: 'approved_no_products',
    subject: "Your store is live — but customers can't buy anything yet",
    body: `Hi {{first_name}},

Great news — your Kuxtoma store has been approved and it's live at {{store_url}}.

But here's the thing: right now, customers who visit your store won't see any products. Which means no orders.

Let's fix that in the next 5 minutes.

How to add your first product:

1. Log in to your dashboard at kuxtoma.com/vendor
2. Click "Products" in the left menu
3. Click "Add Product"
4. Upload a clear photo of your product
5. Add the name, price, and a short description
6. Click Save — it's live instantly

A few quick tips:
- You don't need professional photos to start. A well-lit photo against a plain background works perfectly.
- Write your description the way you'd explain it to a customer in person — simple and clear.
- Start with your 3–5 best-selling products. You can add more as you go.

The first product is always the hardest. After that it takes about 2 minutes per product.

Add your first product now: kuxtoma.com/vendor/products

You're closer than you think.

The Kuxtoma Team`,
  },

  {
    sortOrder: 4,
    name: 'Organise With Categories',
    segment: 'has_products_no_categories',
    subject: 'Organise your store — your customers will thank you',
    body: `Hi {{first_name}},

You've got products on your Kuxtoma store — nice work. Now let's make it easier for customers to find what they're looking for.

Right now, all your products are in one long list. As your catalog grows, that becomes harder to browse. Categories fix that.

What are categories?
Categories are sections that group your products together — for example: "Men's Clothing", "Women's Clothing", "Accessories" — or "Cakes", "Drinks", "Snacks". Whatever makes sense for your business.

How to set up categories:

1. Go to your dashboard → click "Categories" in the left menu
2. Click "Add Category"
3. Give it a name (e.g. "Dresses" or "Skincare")
4. Assign the relevant products to it
5. Save — your store now has a proper menu

A well-organised store keeps customers browsing longer. Longer browsing = more orders.

Set up your categories now: kuxtoma.com/vendor/categories

Takes about 3 minutes. Worth every second.

The Kuxtoma Team`,
  },

  {
    sortOrder: 5,
    name: 'Set Up Payment Details',
    segment: 'no_payment',
    subject: '⚠️ You can\'t get paid yet — here\'s how to fix it',
    body: `Hi {{first_name}},

Your Kuxtoma store is looking good — products are up and you're ready to receive customers.

But there's one important thing missing: your payment details.

Right now, if a customer places an order and pays, we have nowhere to send your money. That means orders can't be completed.

Setting up your payment details takes 2 minutes:

1. Log in to your dashboard at kuxtoma.com/vendor
2. Go to Settings → Payment
3. Enter your bank name, account number, and account name
4. Save

Once that's done, payments from customers will be processed and transferred to your account automatically.

Add your payment details now: kuxtoma.com/vendor/settings/payment

This is the most important step between you and your first sale. Don't let it be the thing that holds you back.

If you run into any issues adding your bank details, reply to this email and we'll sort it out personally.

The Kuxtoma Team`,
  },

  {
    sortOrder: 6,
    name: 'Set Up Delivery Options',
    segment: 'no_delivery',
    subject: 'How will customers receive their orders?',
    body: `Hi {{first_name}},

Your store is nearly complete — products are up, payment is set. There's just one piece left: letting your customers know how they'll receive what they order.

Without a delivery option set up, customers reach the checkout and don't know what to expect. That uncertainty costs you sales.

How to set up your delivery options:

1. Log in to your dashboard
2. Go to Settings → Delivery
3. Choose your delivery method(s):
   - Home delivery — you deliver to the customer's address (set your delivery fee or offer free delivery)
   - Pickup — customers come to you (add your pickup address)
   - Both — give customers the choice
4. Set your delivery fee (if applicable)
5. Save

Not sure what to set? Start with whatever you already do. If you currently deliver via dispatch riders, set home delivery and add your standard fee. You can always update it later.

Set up delivery now: kuxtoma.com/vendor/settings/delivery

Once this is done, your store is fully ready to take orders from end to end.

The Kuxtoma Team`,
  },

  {
    sortOrder: 7,
    name: 'Customise Your Store URL',
    segment: 'no_custom_url',
    subject: "Your store link doesn't have to look like this",
    body: `Hi {{first_name}},

Quick one — have you set your custom store URL yet?

Right now your store link might look something like:
kuxtoma.com/store/store-28471

It works, but it's not exactly something you'd proudly share in your Instagram bio.

A branded URL looks like this:
kuxtoma.com/store/{{store_slug}}

It's cleaner, more memorable, and it signals to customers that your business is serious.

Changing it takes 30 seconds:

1. Log in to your dashboard
2. Go to Settings → Store URL
3. Type your preferred store name (use your business name — keep it short and clean, no spaces)
4. Click Save

That's it. Your new link is live immediately.

Update your store URL now: kuxtoma.com/vendor/settings/store-url

Once you have a link you're proud of, sharing it gets a lot easier.

The Kuxtoma Team`,
  },

  {
    sortOrder: 8,
    name: 'Go Share Your Store',
    segment: 'all',
    subject: 'Your store is ready — have you shared it yet?',
    body: `Hi {{first_name}},

Your Kuxtoma store is set up and ready — products, payment, delivery, everything.

The only thing that's missing now is traffic. And that part is on you.

Here are the 3 fastest things you can do today to get your first visitors:

1. Post your store link on WhatsApp Status right now
This is the single fastest way to reach people who already know and trust you. Post a photo of one of your products with your store link. Do it today, not tomorrow.

2. Update your Instagram bio
Replace whatever is in your bio link with {{store_url}}. Every person who visits your Instagram page will see it.

3. Message 10 people directly
Not a broadcast, not a group message. Ten individual people who have bought from you before or expressed interest. Send them your store link personally and tell them it's live.

You don't need a marketing budget to get your first 10 orders. You need to tell people you exist.

Your store link: {{store_url}}

Go share it. Your first order is closer than you think.

The Kuxtoma Team`,
  },

  {
    sortOrder: 9,
    name: "We're Still Here (Re-engagement)",
    segment: 'inactive_7days',
    subject: "Still thinking about it? We're still here.",
    body: `Hi {{first_name}},

You signed up for Kuxtoma a week ago — and we noticed you haven't had a chance to finish setting up your store yet.

That's completely okay. Life gets busy.

But we didn't want too much time to pass without checking in. Whatever stopped you — whether it was time, uncertainty, or just not knowing where to start — we want to help you work through it.

Here's where your store setup currently stands:
✅ Account created
- Products added: {{products_status}}
- Payment details saved: {{payment_status}}
- Delivery set up: {{delivery_status}}
- Store URL customised: {{url_status}}

The whole thing takes less than 15 minutes from here.

And if you'd prefer, just reply to this email and tell us where you're stuck. We'll walk you through the rest personally — no automated bot, just a real person from our team.

Pick up where you left off: {{dashboard_url}}

We built Kuxtoma for business owners like you. We'd love to see your store live.

The Kuxtoma Team

P.S. If this isn't the right time for you, no worries at all — your account will be here whenever you're ready.`,
  },

  {
    sortOrder: 10,
    name: 'First Order Celebration',
    segment: 'all',
    subject: '🎉 Your first Kuxtoma order just came in!',
    body: `Hi {{first_name}},

This is the message we love sending most.

You just received your first order on Kuxtoma. 🎊

Here's what to do next:

1. View the order details
Log in to your dashboard → Orders. You'll see the customer's name, what they ordered, their delivery address, and payment status.

2. Confirm and fulfil the order
Pack the item, arrange delivery or pickup, and update the order status in your dashboard so your customer knows it's on the way.

3. Mark as delivered when done
Once the order reaches your customer, mark it as delivered. This keeps your store looking active and professional.

That's it. You're officially selling online. 🚀

View your order now: kuxtoma.com/vendor/orders

From here, it only grows. Keep sharing your store link — every share is a potential order.

Your store: {{store_url}}

Celebrating with you,
The Kuxtoma Team`,
  },
];
