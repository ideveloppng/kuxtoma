# Progress Log

Dated log of notable work sessions on this repo. Newest entries at the top.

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
