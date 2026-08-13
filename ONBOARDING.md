# Kuxtoma — Claude Code Onboarding Prompt

Paste this entire file as your first message when starting a new Claude Code session on this project.

---

## What This Project Is

**Kuxtoma** is a multi-tenant SaaS platform that lets Nigerian vendors create and run their own online storefronts. Each vendor gets a store at `{slug}.kuxtoma.com` (subdomain) or their own custom domain. The platform is live and deployed on Vercel.

The project is a **monorepo** with three parts:
- `apps/mobile/` — Expo React Native app (iOS + Android) for vendors and partners
- `packages/core/` — Shared TypeScript library (`@kuxtoma/core`) imported by both web and mobile
- Everything else at the root — the **Next.js 14 App Router web app** (vendor portal, admin panel, customer storefronts, API routes)

---

## Tech Stack

**Web (root)**
- Next.js 14 (App Router, TypeScript)
- Firebase: Auth, Firestore, Storage (client-side via Firebase JS SDK v12; server-side via Firebase Admin SDK)
- Paystack for payments (plan upgrades, Paystack subaccounts for vendor payouts)
- Resend for transactional emails
- Sentry (`@sentry/nextjs`) for error monitoring via `src/instrumentation.ts` + `instrumentation-client.ts`
- Deployed on Vercel; `vercel.json` sets 30s function timeout + security headers
- Tailwind CSS with a strict black/white/grey design system (`#0A0A0A`, `#737373`, `#E5E5E5`)

**Mobile (`apps/mobile/`)**
- Expo SDK 57, Expo Router v3 (file-based routing)
- NativeWind v4 (Tailwind classes in React Native)
- Firebase JS SDK (same as web, with AsyncStorage persistence)
- `react-native-paystack-webview` for in-app payments
- EAS Build for APK/IPA production

**Shared (`packages/core/`)**
- Package name: `@kuxtoma/core`
- Exports: all TypeScript types (`Store`, `Product`, `Order`, `Influencer`, etc.), `formatCurrency`, `formatDate`, email segment helpers
- Does NOT export Firestore functions — both apps have their own `lib/firestore.ts` copies
- Declared as `"@kuxtoma/core": "file:../../packages/core"` in mobile's `package.json` so npm symlinks it

---

## Repository Structure

```
kuxtoma/
├── src/                          ← Next.js web app source
│   ├── app/
│   │   ├── page.tsx              ← Marketing landing page
│   │   ├── vendor/               ← Vendor portal (20 routes)
│   │   ├── admin/                ← Admin panel (12 routes)
│   │   ├── store/[slug]/         ← Customer-facing storefronts
│   │   ├── influencer/           ← Partner/influencer portal
│   │   └── api/                  ← API routes (see below)
│   ├── lib/
│   │   ├── types.ts              ← All shared interfaces (also in packages/core)
│   │   ├── firestore.ts          ← ~70 Firestore CRUD functions
│   │   ├── firebase.ts           ← Firebase client init
│   │   ├── firebase-admin.ts     ← Firebase Admin SDK init
│   │   ├── api-auth.ts           ← verifyFirebaseToken, verifyAdmin, verifyInternalSecret, getClientIp
│   │   └── rate-limit.ts         ← In-process sliding window rate limiter (Map-based)
│   └── components/               ← Shared UI components
├── apps/mobile/
│   ├── app/
│   │   ├── (auth)/               ← login, register, verify, forgot-password
│   │   ├── (vendor)/             ← Full vendor portal (tabs + all sub-screens)
│   │   └── (partner)/            ← Influencer/partner portal
│   ├── context/AuthContext.tsx   ← Auth state for mobile
│   ├── lib/
│   │   ├── firebase.ts           ← Firebase init with AsyncStorage
│   │   ├── firestore.ts          ← Firestore functions (mobile copy)
│   │   └── storage.ts            ← Firebase Storage upload helper
│   ├── metro.config.js           ← Watches monorepo root, enables symlinks
│   ├── eas.json                  ← EAS profiles: preview=APK, production=AAB
│   └── app.json                  ← EAS project ID: 2783a36a-7c5f-422b-a09a-4bdbffc23f33
└── packages/core/
    ├── index.ts                  ← Re-exports types + utils (no Firestore)
    ├── types.ts                  ← All TypeScript interfaces
    └── utils.ts                  ← formatCurrency (NGN), formatDate (Timestamp)
```

---

## How Multi-Tenancy Works

1. `next.config.mjs` has a `rewrites()` rule: any request to a path that does NOT start with `/vendor`, `/admin`, `/influencer`, `/api`, `/partners`, `/legal`, `/contact`, or `/store` is rewritten to `/store/{slug}/*` — this is how `/{slug}` paths serve the vendor's storefront.

2. Custom domains: vendors on the Premium plan can point their own domain to Kuxtoma. The middleware (`src/middleware.ts`) reads the `host` header and looks up `getStoreByCustomDomain(host)` in Firestore. If found, it rewrites the entire request to the store route.

3. Store types: each store has a `storeType` field — `'storefront'` (default general store), `'fashion'` (tailor/fashion house), or `'salon'` (salon/spa). Each has a completely different customer-facing UI.

---

## API Security Model

All API routes are protected by helpers in `src/lib/api-auth.ts`:

- **`verifyFirebaseToken(req)`** — validates Firebase ID token from `Authorization: Bearer {token}` header; returns the UID or null
- **`verifyAdmin(req)`** — calls verifyFirebaseToken then checks `admins/{uid}` exists in Firestore; returns UID or 401
- **`verifyInternalSecret(req)`** — checks `X-Internal-Secret: {INTERNAL_API_SECRET}` header; used for server-to-server calls between API routes
- **`rateLimit(key, limit, windowMs)`** — in-process sliding window; used on `/api/email`, `/api/send-verification`

The `/api/email` route blocks a set of `PRIVILEGED_TYPES` (store_approved, admin_new_vendor, etc.) unless the caller passes the internal secret. Non-privileged types (order_confirmation, etc.) can be called from the client side.

---

## Plan / Feature Gating

Plans are stored in Firestore at `platformConfig/plans` and loaded via `getPlatformPlans()`. The three tiers are (roughly):

| Plan | Key limits |
|------|-----------|
| Starter | 20 products, no subdomain, no custom domain |
| Growth | Unlimited products, subdomain (slug.kuxtoma.com) |
| Premium | Everything + custom domain |

`store.planId` stores the active plan. Gates are checked in the vendor portal pages client-side and enforced in API routes where relevant.

---

## Vendor Portal Routes (web — `src/app/vendor/`)

- `/vendor` — Dashboard (KPIs, recent orders, store URL share bar)
- `/vendor/products` — Product list + add/edit (variants, images, sale price, stock)
- `/vendor/orders` — Orders list + detail + status update + bank transfer receipt
- `/vendor/categories` — Category CRUD
- `/vendor/customers` — Customer list + detail
- `/vendor/reviews` — Product reviews + order ratings
- `/vendor/returns` — Return requests
- `/vendor/discounts` — Discount codes
- `/vendor/analytics` — Revenue/orders charts, per-product breakdown
- `/vendor/referrals` — Referral link, commission history, withdrawal
- `/vendor/plan` — Current plan + upgrade CTA
- `/vendor/help` — Help articles seeded by admin
- `/vendor/settings/profile` — Store name, logo, banner, description, contact
- `/vendor/settings/social` — Social links (IG, TikTok, FB, Twitter, YouTube)
- `/vendor/settings/url` — Store slug, subdomain, custom domain
- `/vendor/settings/promotions` — Announcement bar + promo banners
- `/vendor/settings/sections` — Homepage product section builder
- `/vendor/settings/payment` — Bank account details, Paystack subaccount, bank transfer toggle
- `/vendor/settings/delivery` — Delivery zone builder (Nigerian states)
- `/vendor/salon/` — Salon-specific: services, categories, availability, blocked slots, appointments
- `/vendor/fashion/` — Fashion-specific: styles (with measurement templates), categories, custom orders

---

## Admin Panel Routes (web — `src/app/admin/`)

- `/admin` — Dashboard
- `/admin/vendors` — Vendor list, approve/reject/suspend stores
- `/admin/subscriptions` — Plan upgrade requests
- `/admin/domains` — Custom domain activation
- `/admin/broadcasts` — Send push notifications to all vendors
- `/admin/email-templates` — Edit transactional email templates
- `/admin/plan-promos` — Create promo codes for plan upgrades
- `/admin/referrals` — Influencer commission management, withdrawal approvals
- `/admin/influencers` — Influencer list
- `/admin/analytics` — Platform-wide analytics
- `/admin/messages` — Support inbox (contact form messages)
- `/admin/help` — Help article management
- `/admin/pricing` — Edit plan definitions
- `/admin/settings` — Platform payment config (Paystack keys, bank details)
- `/admin/push-notifications` — Push notification history

---

## Customer Storefront Routes (web — `src/app/store/[slug]/`)

- `/[slug]` — Homepage with hero slider + product grids (via `StorefrontClient.tsx`)
- `/[slug]/shop` — Shop page with sidebar filter (categories, price range, in-stock toggle) + sort
- `/[slug]/product/[id]` — Product detail + add to cart + reviews
- `/[slug]/checkout` — Checkout (address, payment method selection)
- `/[slug]/orders/[id]` — Order tracking
- `/[slug]/track` — Order lookup by email
- `/[slug]/auth` — Guest auth (verify email to place order)
- `/[slug]/account` — Customer account (order history, wishlist)
- `/[slug]/services` — Salon service booking flow
- `/[slug]/custom-request` — Fashion custom order form
- `/[slug]/styles/[styleId]` — Fashion style detail + measurement form

The storefront layout (`src/app/store/[slug]/layout.tsx`) provides:
- `CategoriesContext` — lets child pages call `setCategories(cats)` to populate the sticky `CategoryNav` bar
- `useStore()` — store data
- `useCart()` — cart state (add, remove, update quantity)

---

## Mobile App (Expo — `apps/mobile/`)

**Auth flow**: register → 6-digit email verification (via `/api/verify-email`) → vendor or partner tab navigator

**Vendor tab bar** (4 tabs): Dashboard · Orders · Products · More

**Vendor screens implemented**:
- Dashboard: KPIs, recent orders, plan banner
- Orders: status-filtered list, order detail, bank transfer receipt viewer, status update
- Products: list with active toggle, add/edit form with image picker + variants
- More tab: links to Categories, Returns, Customers, Reviews, Discounts, Analytics, Referrals, Plan, Settings
- Settings sub-screens: profile, social, URL, promotions, sections, payment, delivery
- Salon sub-screens: services, categories, appointments, availability
- Fashion sub-screens: styles, categories, custom orders
- Plan upgrade: Paystack webview payment

**Partner (influencer) screens**: Dashboard, Commissions, Profile, Settings, Support

**EAS Build**:
- Preview profile → APK (for sideloading on Android for testing)
- Production profile → AAB (for Google Play)
- Run from `apps/mobile/` directory: `eas build --platform android --profile preview --non-interactive`
- EAS account: `ideveloppng` (idevelopp.us@gmail.com)
- Last successful APK build: `eb71726a-d454-4a7a-8b02-d5ae5f3a6643`

---

## Key Environment Variables

**Web (Vercel)**:
```
NEXT_PUBLIC_FIREBASE_API_KEY
NEXT_PUBLIC_FIREBASE_APP_ID
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
NEXT_PUBLIC_FIREBASE_PROJECT_ID
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
FIREBASE_PROJECT_ID
FIREBASE_CLIENT_EMAIL
FIREBASE_PRIVATE_KEY
PAYSTACK_SECRET_KEY
RESEND_API_KEY
INTERNAL_API_SECRET          ← required; breaks privileged email sending if missing
NEXT_PUBLIC_SENTRY_DSN       ← optional; disables error reporting if missing
SENTRY_ORG
SENTRY_PROJECT
SENTRY_AUTH_TOKEN
```

**Mobile (`.env` in `apps/mobile/`)**:
```
EXPO_PUBLIC_BASE_URL                    ← e.g. https://kuxtoma.com
EXPO_PUBLIC_FIREBASE_API_KEY
EXPO_PUBLIC_FIREBASE_APP_ID
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
EXPO_PUBLIC_FIREBASE_PROJECT_ID
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET
```

---

## GitHub & Deployment

- Repo: `https://github.com/ideveloppng/kuxtoma`
- Branch: `main` (auto-deploys to Vercel on push)
- CI: `.github/workflows/ci.yml` — lint + build gate on every push
- Git user on this machine: Promise Owoh

---

## Commit Style

Always run commits directly (not hand them back as commands). Commit messages follow conventional style: one-line summary, blank line, bullet points for details. Always include `Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>` as the last line.

---

## What To Do Next (Known Pending Items)

1. **Test the APK** — install `eb71726a` build on an Android device, go through register → verify → vendor dashboard → add product → place test order from the web storefront
2. **iOS build** — run `eas build --platform ios --profile preview` from `apps/mobile/` (requires Apple Developer account setup)
3. **Push mobile env vars to EAS** — add the `EXPO_PUBLIC_*` vars in the Expo dashboard under the `preview` environment so EAS builds pick them up
4. **Firebase indexes** — run `firebase deploy --only firestore:indexes` to push the composite indexes in `firestore.indexes.json`
5. **Add `INTERNAL_API_SECRET` to Vercel** — if not already set; without it, privileged email types (store_approved, etc.) return 401

---

## Design System

The UI uses a strict minimal palette — do not deviate from it:
- Black: `#0A0A0A`
- Mid-grey (labels, placeholders): `#737373`
- Light grey (borders): `#E5E5E5`
- Near-white (backgrounds): `#F5F5F5`
- Accent (buttons, active states): `#0A0A0A` (black)
- No rounded corners by default — sharp edges everywhere
- Typography: `text-[10px] font-bold uppercase tracking-widest` for labels; `font-bold tracking-tighter` for headings
- No emojis in UI

---

*Last updated: 2026-08-06 after completing the EAS Android APK build fix and storefront e-commerce upgrade.*
