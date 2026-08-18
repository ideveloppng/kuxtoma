# Kuxtoma

Multi-tenant e-commerce SaaS. Vendors (fashion boutiques, salons/spas) get a
hosted storefront at `/store/[slug]` plus a dashboard to manage products,
orders, discounts, customers, and referrals. Includes an influencer/referral
program and an admin backoffice. A companion Expo app gives vendors a mobile
dashboard.

## Monorepo layout

- **Root** — Next.js 14 (App Router) web app. This is the storefront,
  vendor dashboard, admin backoffice, and public marketing/legal pages.
- **`apps/mobile/`** — Expo (SDK 57) / React Native vendor app. Has its own
  [CLAUDE.md](apps/mobile/CLAUDE.md) and
  [AGENTS.md](apps/mobile/AGENTS.md) — read the latter before touching Expo
  code, it flags an SDK version trap.
- **`packages/core/`** — Shared code (Firestore helpers, types, email
  templates/segments, merge-tag utils) consumed by both the web app and the
  mobile app via `file:../../packages/core`.

## Stack

- Next.js 14, React 18, Tailwind, Framer Motion
- Firebase (client SDK + `firebase-admin`) — Firestore is the primary
  datastore; rules live in `firestore.rules` / `storage.rules`, indexes in
  `firestore.indexes.json`
- Resend for transactional email, Paystack for payments (mobile app)
- `@anthropic-ai/sdk` — powers an in-app AI assistant feature
- Sentry (`@sentry/nextjs`) for error monitoring
- Deployed on Vercel (`vercel.json`); mobile builds via EAS (`eas.json`)

## App routes of note (`src/app/`)

- `vendor/*` — vendor dashboard (products, orders, discounts, customers,
  analytics, referrals, salon/fashion-specific sections, settings)
- `store/[slug]` — public storefront, one per vendor
- `admin/*` — internal backoffice (vendors, influencers, subscriptions,
  broadcasts, pricing, push notifications)
- `influencer/*` — influencer registration, profile, commissions
- `partners/*`, `legal/*`, `contact/` — marketing/static pages
- `api/*` — route handlers (Paystack, email, referral, domain, admin ops)

## Commands

Web app (run from repo root):
```
npm run dev      # Next.js dev server
npm run build
npm run lint
```

Mobile app (run from `apps/mobile/`):
```
npm run start                        # expo start (Metro only)
npm run ios                          # expo run:ios — build + launch on simulator
npm run android                      # expo run:android
npx expo run:ios --device "<name>"   # build + launch on a physical iPhone
eas build --platform android --profile preview   # cloud-built standalone APK
```

`apps/mobile` has native modules not covered by Expo Go (Paystack webview,
linear-gradient, reanimated/worklets, etc.) and is on a very recent Expo SDK
Expo Go may not support yet — use a dev-client build (`expo run:*`) instead
of `expo start --go` / Expo Go.

## Notes

- No test suite is wired up yet at the root or in `apps/mobile`.
- See [progress.md](progress.md) for a dated log of session-to-session work.

### Known quirks (`apps/mobile`)

- **Fresh install on Apple Silicon can break `nativewind`'s CSS transform.**
  If `expo run:ios` / `expo prebuild` fails with
  `Cannot find module '../lightningcss.darwin-arm64.node'`, it's an npm
  optional-dependency resolution bug — the lockfile pulls in
  `lightningcss-darwin-x64` instead of the arm64 build for the nested
  `react-native-css-interop → lightningcss@1.27.0` dependency. Fix:
  `npm install lightningcss-darwin-arm64@1.27.0 --no-save` from
  `apps/mobile/`, then re-run. This isn't persisted in `package.json`/lockfile,
  so it may need to be redone after a clean reinstall.
- **Non-fatal red screen on launch**: `Module provider RNDatePickerManager
  does not conform to RCTModuleProvider`. `react-native-date-picker@5.0.13`
  (the latest published version) hasn't been updated for RN 0.86's stricter
  native module registration. It's a dev-mode `console.error` surfaced as a
  full-screen overlay, not a crash — dismiss it (ESC in the simulator, or
  tap Dismiss on device) and the app continues normally. Worth watching for
  an upstream fix or swapping the library if it starts causing real issues.
- **Expo Go won't run this app.** The project is on Expo SDK 57 (very
  recent — Expo Go's App Store build lags SDK npm releases by days/weeks),
  and it has native modules Expo Go doesn't bundle anyway (Paystack webview,
  `react-native-linear-gradient`, Reanimated/Worklets, the date picker). Use
  a custom dev client (`expo run:ios` / `expo run:ios --device`) instead of
  `expo start --go`.
- **Physical iOS device builds** (`expo run:ios --device "<name>"`) need,
  one-time, per machine/device pair:
  1. An Apple ID added in Xcode (Settings → Accounts) with a Team set on
     the `Kuxtoma` target's Signing & Capabilities (Automatically manage
     signing). A free "Personal Team" works, **except** it can't provision
     the Push Notifications capability — remove that capability from the
     target if you hit `Cannot create an iOS App Development provisioning
     profile ... do not support the Push Notifications capability`.
  2. **Developer Mode** enabled on the device itself: Settings → Privacy &
     Security → Developer Mode → toggle on → restart → confirm. Without
     this, install succeeds but launch fails with `Developer Mode disabled`.
  3. After first install, the dev certificate must be trusted on-device:
     Settings → General → VPN & Device Management → Developer App → trust it.
     Without this: `invalid code signature ... has not been explicitly
     trusted by the user`.
  4. The first codesign invocation triggers several (one per framework,
     since CocoaPods signs in parallel) macOS keychain prompts —
     "Always Allow" each one.
- **`icon.png` / `iconwhite.png` were broken exports** (fixed 2026-08-18):
  they were non-square 2814×3159 four-tile sheets instead of a single
  square icon, which is why the iOS home-screen icon rendered
  oversized/distorted. Fixed by top-anchored square-cropping both to
  2814×2814 (`iconwhite.png` keeps alpha for use on dark in-app
  backgrounds; `icon.png` is flattened onto opaque white since iOS icons
  can't have alpha). The splash screen (`app.json` → `expo.splash.image`)
  now reuses `iconwhite.png` instead of the separate `splash-icon.png`.
  **Not yet fixed:** `android-icon-foreground.png` is a completely
  different, unrelated placeholder graphic (a generic chevron), not the
  Kuxtoma mark — needs a proper adaptive-icon export (with safe-zone
  padding) before Android's launcher icon is correct.
- **~~EAS builds fail with `git status -s -uall exited with non-zero code:
  128`~~ — fixed 2026-08-18.** Root cause: `.claude/worktrees/<agent-id>/`
  (a Claude Code agent's local worktree) had been accidentally committed
  as a submodule-like gitlink; its internal `.git` pointer referenced an
  absolute path from before this machine's username changed, which broke
  *any* full-tree git operation (`status`, plain `diff`, `merge`) the
  moment it existed as a tracked entry — not just for EAS. Fixed by
  untracking it (`git update-index --force-remove`, since `git rm`
  itself tried to inspect the broken gitlink and failed the same way)
  and adding `.claude/worktrees/` to `.gitignore`. If something like this
  recurs: `git ls-files | grep worktrees` to spot a tracked gitlink, and
  `git update-index --force-remove <path>` to remove it without git
  trying to peek inside it first.
