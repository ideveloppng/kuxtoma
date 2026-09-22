# Progress Log

Dated log of notable work sessions on this repo. Newest entries at the top.

---

## 2026-09-21

- **Added a fourth business type: Restaurant** (`storeType: 'restaurant'`), on web and
  in `apps/mobile`. Deliberately built on the existing `products` / `orders` /
  checkout path (like Online Store) instead of a separate data model like fashion
  and salon, so cart, Paystack, discounts, reviews and customers all work unchanged.
  - **Registry:** new `src/lib/storeTypes.ts` (mirrored in `packages/core/`) is now
    the single source for type labels/descriptions and `buildDefaultSections`, which
    used to be copy-pasted in four files (web + mobile `settings/profile` and
    `settings/sections`). The web app does **not** import `@kuxtoma/core`, so shared
    logic is duplicated by convention: `storeTypes.ts` and `restaurant.ts` exist in
    both `src/lib/` and `packages/core/` and must be kept in sync by hand.
  - **Data model** (`types.ts`, both copies): `Store.restaurant` (`RestaurantSettings`:
    per-day hours, timezone, pause switch, delivery/pickup, min order, prep times,
    scheduling rules); `Product` gained `trackStock`, `isSoldOut`, `prepTimeMins`,
    `dietaryTags`, `modifierGroups`; `Order` gained `fulfillmentType`, `scheduledFor`,
    `orderNote`; `OrderItem` gained `modifiers`/`note`; new `ready` order status;
    `CartItem` gained `lineKey`/`modifiers`/`note`. **No `firestore.rules` change
    needed.**
  - **`restaurant.ts`** holds the pure logic: open/closed status (incl. overnight
    hours), scheduled-order slot generation and validation (timezone-aware, default
    `Africa/Lagos`), modifier validation/pricing, food status wording/flow.
  - **Stock:** `createOrderAtomic` skips the stock check/decrement when
    `trackStock === false`, and now rejects any product with `isActive === false` or
    `isSoldOut` (this also applies to non-restaurant stores). Menu items are saved
    with `stock: 9999` as a placeholder so legacy screens reading `stock` don't show
    "out of stock".
  - **Vendor web:** nav group + mobile-web More hub, `/vendor/products` becomes the
    menu editor (dietary tags, prep time, add-on groups via
    `ModifierGroupsEditor`, per-item "sold out today"), new `/vendor/restaurant`
    (Hours & Ordering), orders page with Preparing / Ready / Out for delivery
    wording, pickup vs delivery, scheduled time, customer note and add-ons.
  - **Storefront:** `RestaurantStorefront` (menu by category, search, open/closed
    banner, add-on modal). `/shop` and `/product/[id]` redirect to the menu for
    restaurants so required add-ons can't be skipped. Checkout gained
    pickup/delivery (no fee/address for pickup), ASAP vs scheduled slot picker,
    order note, min-order check, and a submit-time re-check of hours against fresh
    store data. Customer orders/track pages show food statuses.
  - **Revenue:** `ready` added to every "counts as revenue" status list (web +
    mobile). Easy to miss when adding a status.
  - **Mobile:** same nav/tab/home changes, shared `RestaurantItemFields` in both
    product screens, `restaurant/settings.tsx` (Hours & Ordering), food-aware order
    list/detail.
  - **Not done / known gaps:** (1) scheduled-time and hours rules are enforced
    client-side only, like the rest of checkout (orders are created straight from
    the browser). (2) Order emails (`order_confirmation`, `vendor_new_order`) don't
    mention pickup/scheduled time yet; only `order_status_update` is food-aware.
    (3) Wishlist "add to cart" in the customer account page bypasses add-on
    selection. (4) Variant products carried over from an Online Store keep their
    variants until re-saved as menu items. (5) Mobile changes are typechecked only
    (the app has ~15 unrelated pre-existing TS errors) and have not been run on a
    device.

---

## 2026-08-22

- **Restyled the vendor dashboard's mobile web view to match `apps/mobile`**,
  after mocking up the direction as a standalone Artifact and getting
  sign-off. Desktop is unchanged (still the black sidebar, square corners);
  below the `lg` breakpoint the dashboard now looks like the native app:
  - `tailwind.config.ts` gained the mobile app's color/radius tokens
    (`ink`, `surface`, `panel-dark`, `muted`, `success`, `warning`,
    `danger`, `hairline`). `globals.css`'s sitewide
    `border-radius: 0 !important` reset is now scoped to exclude a new
    `.vendor-shell` wrapper class, so rounded corners only apply inside the
    vendor dashboard — storefront/admin/marketing are untouched.
  - New `src/components/vendor/` library (`Card`, `StatCard`,
    `MobileHeader`, `BackButton`, `TabBar`, `NotificationBell`, `icons.tsx`)
    shared across the redesigned pages.
  - `vendor/layout.tsx`: below `lg`, the hamburger-drawer sidebar is
    replaced by a floating pill bottom tab bar (Home/Orders/
    Products·Styles·Services-by-storeType/Analytics/More — an exact port
    of the native `FloatingTabBar`), shown only on those 5 routes; every
    other vendor route gets a `MobileHeader` (circular back button + title)
    instead, mirroring how the native app only shows its tab bar on actual
    tab screens and uses a stack header everywhere else.
  - `vendor/page.tsx` (Home) rebuilt pixel-for-pixel against
    `apps/mobile/app/(vendor)/(tabs)/index.tsx` for the mobile view: dark
    header with avatar, revenue hero card, stat chips, bank-transfer
    banner, quick actions, recent orders, upgrade banner.
  - `vendor/settings/page.tsx` is now the "More" hub on mobile (was a bare
    `redirect('/vendor/settings/profile')`, which meant the new bottom
    nav's More tab could never be reached — it just bounced straight to
    Profile every time). Ported section-by-section from native
    `more.tsx`; redirects to Profile only above the `lg` breakpoint, where
    desktop's existing tab-strip UI still owns that route.
  - New `/vendor/notifications` page (web) and
    `apps/mobile/app/(vendor)/notifications.tsx` (native, newly added to
    the vendor stack) — a real notifications list (pending-payment /
    bank-transfer-verification orders), not just a shortcut to Orders.
    Wired to a new `NotificationBell` shown near the avatar on mobile web,
    near the avatar on native, and in the desktop top bar.
- **Bug-fix pass after live testing on a real vendor account**, all found
  by the user clicking through the deployed mockup and this branch:
  - WhatsApp bubble's fixed bottom offset overlapped the new bottom tab
    bar — it now lifts above the tab bar only on tab routes
    (`WhatsAppWidget`'s new `liftForMobileTabBar` prop).
  - The center tab bar item's label was hardcoded to the accent color
    regardless of focus state, in **both** `TabBar.tsx` (web) and
    `apps/mobile/app/(vendor)/(tabs)/_layout.tsx` (native) — so it looked
    "active" on every page, including e.g. the More hub. Fixed to use the
    same focused/unfocused color as the other four tabs.
  - "New Product" quick action now deep-links into the actual add-product
    form (`/vendor/products?new=1`, read by a `useSearchParams` effect
    that calls the existing `openNew()`) instead of just the product list.
  - Systemic sweep: five pages (`products`, `customers`, `orders`,
    `returns`, `plan/upgrade/[planId]`) each hand-rolled their own
    "← Back to X" text link for in-page detail views — replaced all five
    with the shared `BackButton` (circular icon on mobile, original text
    link preserved on desktop).
- **Completed the Google Sign-In setup from the previous session**:
  enabled the Google provider in Firebase Console (Authentication →
  Sign-in method), retrieved the auto-generated Web client ID from the
  provider's "Web SDK configuration" panel, set it as
  `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in `apps/mobile/.env`, and pushed it
  to EAS (`eas env:push preview --path .env`). A fresh EAS build is still
  needed before it's live on-device — `expo-crypto` (used by the Google
  sign-in flow) isn't in any build shipped so far.
- Note: root-level `app.json` and `eas.json` (flagged as stray/unrelated
  on 2026-08-18) are still sitting untracked — left alone again, still
  needs the user's own review.

---

## 2026-08-19 (later)

- **Fixed the Android app icon and splash screen** (the Android
  counterpart to the iOS icon/splash work earlier today):
  `android.adaptiveIcon.foregroundImage` had never been updated off the
  original wrong placeholder graphic (a generic chevron) — replaced with
  `iconwhite.png`. Separately, Android had **no custom splash at all**:
  the legacy top-level `splash` app.json key only applies to iOS on this
  SDK version; Android needs the `expo-splash-screen` config plugin
  explicitly added to `plugins`, which it never was, so Android fell back
  to its OS-default (launcher icon on white). Added the plugin, removed
  the now-redundant top-level `splash` key. Verified both on a local
  Android emulator after a fresh install.

- **Fixed the Android APK crash on launch**: EAS cloud builds don't see the
  local `.env` file — they only see env vars explicitly stored in EAS. None
  had ever been set for the `preview` build profile, so every EAS-built APK
  shipped with a missing Firebase API key and crashed instantly on
  `FirebaseError: Firebase: Error (auth/invalid-api-key)`. Fixed by running
  `eas env:push preview --path .env` (pushes local env vars to EAS). Same
  gap almost certainly needs `eas env:push production --path .env` before
  a production/Play Store build, and after any future rotation of the
  `.env` values.
- **Fixed the Android keyboard covering inputs/buttons app-wide.** Root
  cause: the 4 auth screens had `KeyboardAvoidingView` explicitly disabled
  on Android (`behavior={... : undefined}`); 20 other screens (vendor
  forms, including product create/edit) had no keyboard-avoidance at all.
  No shared Screen/Form wrapper exists in this codebase, so each of the 24
  files needed its own fix. Also fixed a layout bug on the product
  Price/Sale Price row (missing `flex: 1` on the field wrappers) found
  while diagnosing why users "couldn't type" in those fields — the real
  issue was the keyboard hiding them, not the fields themselves. Verified
  the keyboard fix on the login screen using a local Android emulator.
- Diagnosed both of the above by installing the built APK on a local
  Android emulator (`emulator -avd Pixel_8_API_35`) and reading `adb
  logcat` directly, rather than guessing — much faster than iterating
  blind against the user's physical device.
- Attempted a local `expo run:android` build (as a faster alternative to
  EAS cloud builds for iteration) — failed after ~20 min on
  `react-native-worklets`/`react-native-screens` CMake configuration
  (NDK/CMake are installed, but something in the toolchain doesn't line
  up). Not investigated further since EAS cloud builds work fine; worth
  revisiting if faster local iteration is needed later.

---

## 2026-08-19

- **Follow-up on the app icon fix**: square-cropping alone (2026-08-18)
  wasn't enough — the artwork touched the canvas edges with zero margin,
  which still read as "overflowing" next to stock icons that all have
  visible padding. Scaled the artwork to ~72% of the canvas, centered.
  Confirmed on the simulator home screen.
- Along the way, found the **native `ios/` project wasn't picking up
  asset changes on incremental builds** — `expo run:ios` only generates
  `AppIcon.appiconset`/the splash storyboard image once; it doesn't
  re-copy them when the source files under `apps/mobile/assets/` change
  on a later build. Worked around locally by writing directly into
  `ios/.../AppIcon.appiconset/`. This only matters for *this* checkout —
  `ios/` is gitignored, so a fresh `expo prebuild` anywhere else will
  generate correctly straight from the (now-fixed) source assets.
- Also discovered while in there: the **splash screen logo had never
  actually been generated** — `SplashScreen.storyboard` referenced an
  image asset that didn't exist in `Images.xcassets` at all (blank
  splash), and separately the storyboard's background color was hardcoded
  to `systemBackgroundColor` (white) rather than the `#0A0A0A` configured
  in `app.json`. Created the missing `SplashScreen.imageset` (from
  `iconwhite.png`) and fixed the background color. Verified the asset
  compiles correctly into the app's `Assets.car`, but could not get a
  clean screenshot of the actual splash moment — it renders too briefly
  to reliably catch with screenshot polling. Worth a quick manual look
  next time the app is launched fresh.

---

## 2026-08-18

- **Got `apps/mobile` running on a physical iPhone**, after a long chain of
  environment issues (all documented in
  [CLAUDE.md](CLAUDE.md#known-quirks-appsmobile)):
  - `expo start` was first run from the repo root (no expo there — mobile
    only) and then `npm install expo` was mistakenly run at root too;
    verified that failed install touched nothing (no diff, no stray
    `node_modules/expo`).
  - Tried Expo Go next; blocked by two separate things: our own leftover
    background Metro servers holding port 8081 across several attempts,
    and then a real blocker — Expo Go's App Store build doesn't yet support
    this project's Expo SDK 57. Switched to a custom dev-client build.
  - Walked through first-time Xcode device-signing setup: added an Apple ID,
    hit "Personal Team can't provision Push Notifications" (removed that
    capability), enabled Developer Mode on the device, trusted the dev
    certificate on-device, and clicked through several keychain "Always
    Allow" prompts (parallel codesigning of each framework).
  - End result: `npx expo run:ios --device "iDevelopp NG"` builds, installs,
    and launches successfully. Same non-fatal `RNDatePickerManager` warning
    as the simulator — dismiss and the app works.
- **Fixed the app icon.** `assets/icon.png` / `iconwhite.png` turned out to
  be broken exports — a non-square 2814×3159 four-tile sheet, not a single
  icon — which is why the iOS home-screen icon rendered oversized/distorted
  ("bigger than the container"). Square-cropped both, flattened `icon.png`
  onto opaque white (iOS icons can't have alpha), verified on the simulator
  home screen (via Spotlight search) that it now renders correctly. Reused
  `iconwhite.png` for the splash screen (`app.json`) per request, instead of
  the separate `splash-icon.png`. **Flagged but not fixed:**
  `android-icon-foreground.png` is an unrelated placeholder graphic, not the
  Kuxtoma mark — needs a real adaptive-icon export.
- **Rebuilt the Android APK via EAS** (`preview` profile) after the user
  reported an earlier APK crashed on launch. Hit a second environment bug
  along the way: `eas build` shells out to `git status` internally, which
  failed on this machine (worked around in the moment with `EAS_NO_VCS=1`).
  Build succeeded (includes the icon fix above):
  https://expo.dev/accounts/ideveloppng/projects/kuxtoma/builds/ba2f65a2-915f-46d0-9c19-65f0e9848aa5
  — open that link on the Android device to install. Whatever caused the
  *previous* APK to crash on launch is unconfirmed (no logs from that run
  were available), so it's worth a fresh install-and-test rather than
  assuming this build is a guaranteed fix for that specific crash.
- **Found and fixed the actual cause of the git bug above** (it turned out
  to affect far more than just EAS): `.claude/worktrees/agent-aff5766048aa17acd`
  — a leftover Claude Code agent worktree — had been accidentally committed
  to the repo as a submodule-like gitlink. Its internal `.git` pointer
  referenced an absolute path from before this machine's username changed
  (`promiseowoh` → `user`), which broke *any* full-tree git operation
  (`status`, plain `diff`, `merge`, `rebase`) the instant it was tracked —
  not just EAS builds. This was very likely also breaking git for anyone
  else who ever cloned this repo, since the path was hardcoded and
  machine-specific from the start. Fixed by untracking it and adding
  `.claude/worktrees/` to `.gitignore` — see
  [CLAUDE.md](CLAUDE.md#known-quirks-appsmobile) for the exact recovery
  steps if it recurs. Merged and pushed cleanly to `origin/main` after
  this fix (there was one unrelated new commit on the remote,
  `ONBOARDING.md`, which merged with no conflicts).
- Along the way, noticed **unrelated pre-existing uncommitted files at the
  repo root** — a stray `eas.json` (partially staged with a stale empty
  blob) and an untracked `app.json`, both unrelated to this session's work
  and looking like leftovers from an earlier, incomplete `eas init` run at
  the repo root instead of `apps/mobile/`. Left them exactly as found
  (stashed and restored around the merge) — not committed, not deleted.
  Worth the user's own review/cleanup.

---

## 2026-08-17

- Created this file and root [CLAUDE.md](CLAUDE.md) — neither existed before.
  `apps/mobile/CLAUDE.md` already existed (just imports `apps/mobile/AGENTS.md`).
- Built and launched `apps/mobile` on the iOS Simulator (iPhone 17 Pro) via
  `npx expo run:ios`. No `ios/` directory existed yet, so this was a
  first-time native prebuild: Expo generated `ios/`, CocoaPods install, then
  an Xcode debug build — succeeded (0 errors).
- Hit and fixed a blocker: prebuild/Metro failed with `Cannot find module
  '../lightningcss.darwin-arm64.node'` (npm resolved the x64 build of
  `lightningcss` instead of arm64 for a nested `nativewind` dependency, an
  npm optional-deps bug on this Apple Silicon machine). Fixed with
  `npm install lightningcss-darwin-arm64@1.27.0 --no-save` in
  `apps/mobile/`, documented in [CLAUDE.md](CLAUDE.md#known-quirks-appsmobile).
- After that fix, the app built, installed, and launched successfully.
  On first launch it showed a red-screen dev warning — `Module provider
  RNDatePickerManager does not conform to RCTModuleProvider` — from
  `react-native-date-picker@5.0.13` not being updated for RN 0.86's module
  registration. Confirmed non-fatal: dismissing it reveals the real app
  (onboarding screen "Your store, live in minutes." rendered correctly).
  Also documented in CLAUDE.md as a known quirk to watch.
- **Net result: `apps/mobile` builds and runs on the iOS Simulator.** No
  code changes were made to the app itself — both issues were local dev
  environment fixes.
