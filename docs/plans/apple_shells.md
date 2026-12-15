# Plan: Free Shells for macOS and iPhone (No Paid License at Start)

Status: Planned / evaluation (added 2026-12-13). Constraint: **no paid
Apple license at the start** — the free path comes first, paid
distribution is a later decision gate.

## Recommendation in one line

Ship a **hosted, installable web app (PWA) built from the existing
shared UI** as the free macOS + iPhone shell (Phase A), offer an
**unsigned Electron macOS build for technical users** as an optional
sideload (Phase B), and defer **Capacitor iOS / notarized macOS** until
the Apple Developer Program fee is justified (Phase C). Tauri is not a
free bypass: macOS notarization and iOS distribution carry the same
Apple fees (see [`tauri_evaluation.md`](./tauri_evaluation.md)).

## Why Apple is different

- **macOS:** anyone can build and run an app locally for free. The fee
  ($99/year Apple Developer ID, see [`signing.md`](./signing.md) §macOS)
  only buys *notarization* — without it Gatekeeper quarantines
  downloaded apps and non-technical users must right-click → Open (or
  clear quarantine manually). That friction is acceptable for a
  technical-user sideload, not for a public release.
- **iPhone/iOS:** distribution is gated. A free "personal team"
  provisioning profile installs only on your own devices and expires
  after 7 days (max 3 sideloaded apps). TestFlight and the App Store
  require the paid Apple Developer Program. There is no official free
  way to put a native app on other people's iPhones — which is exactly
  why the web app is the free iPhone path.
- **Web/PWA:** no store, no license, no notarization. HTTPS hosting on
  a free static tier (e.g. GitHub Pages / Cloudflare Pages / Netlify
  free) costs $0, updates are instant, and the same build serves
  macOS, iPhone, Android, and desktop browsers.

## Options compared

| Option | Cost | macOS | iPhone | Main limitation |
|---|---|---|---|---|
| Hosted PWA from existing UI (recommended v1) | $0 (free static hosting) | Installable via browser (Chrome/Safari "Add to Dock/Home Screen"), or plain browser tab | Safari "Add to Home Screen", standalone window | No native file dialogs; browser storage can be evicted; PDF via browser print |
| Electron macOS build, unsigned (existing shell) | $0 to build | Full desktop app, same as Linux/Windows | N/A | Gatekeeper quarantine without notarization; must be built on macOS or a macOS CI runner |
| Capacitor iOS (mirror of [`android_capacitor.md`](./android_capacitor.md)) | $0 personal-team (own device, 7-day expiry) / $99/yr for TestFlight+App Store | N/A | Native shell, Filesystem/Share adapters | Public distribution is paid-only; defer to Phase C |
| Tauri macOS/iOS | Same Apple fees as above | Smaller binary (see [`tauri_evaluation.md`](./tauri_evaluation.md)) | Same iOS gate | Not a free bypass; shell decision stays separate |

## Phase A — Hosted PWA / web app (free, do first)

The built UI in `dist/` is already a static site with a relative base
(`VITE_BASE_PATH` in [`vite.config.js`](../../vite.config.js:4)), so a
PWA is an adapter + manifest + service worker, not a rewrite. `core/`
stays platform-agnostic and untouched.

- [ ] Add a web manifest (`name`, `short_name`, `display: standalone`,
      theme/background colors, icons derived from
      [`build/icon.png`](../../build/icon.png) at 192/512 px plus a
      180 px `apple-touch-icon`) and the iOS meta tags Safari needs
      (`apple-mobile-web-app-capable`, status-bar style, title).
- [ ] Add a service worker that caches the app shell and
      `templates/` for offline use, with an explicit update prompt —
      never serve a stale UI silently (the stale-cache trap documented
      in [`docs/desktop.md`](../desktop.md)).
- [ ] Implement a **browser storage adapter** behind the same seam the
      shells already use: profile + settings persistence in IndexedDB
      (preferred over `localStorage` for size/robustness), with
      JSON import/export as the explicit backup/restore path. Detect
      the shell the way [`ui/app.js`](../../ui/app.js:51) already
      detects `window.electronAPI`.
- [ ] Export paths per browser reality: HTML/JSON as downloads,
      PDF via the browser print dialog (the Electron
      `printToPDF` path in [`apps/electron/main.js`](../../apps/electron/main.js:412)
      is unavailable here — degrade gracefully per the error contract
      in [`docs/web_ui_architecture.md`](../web_ui_architecture.md) §10,
      never a silent failure).
- [ ] Phone layout (shared with [`android_capacitor.md`](./android_capacitor.md)):
      single-column editor/preview switching, touch targets ≥ 44 px,
      keyboard handling, safe-area insets for notched iPhones.
- [ ] Host on a free static tier over HTTPS (required for service
      workers/PWA install), with a strict Content-Security-Policy and
      **no analytics/trackers** — the local-first privacy promise in
      the root `readme.md` must hold for the hosted build too.
- [ ] Document install steps ("Add to Home Screen" on iPhone,
      "Install app" on macOS Chrome/Safari) in `docs/`; add a customer
      summary to the root `readme.md` only once shipped.

Known iOS limits to document honestly: no install prompt (manual
"Add to Home Screen"), storage may be evicted under pressure (prompt
the user to export a JSON backup), no File System Access API (file
pickers + downloads/share sheet instead).

## Phase B — Unsigned Electron macOS build (free, technical users)

- [ ] Add a `mac` target (dmg + zip) to the `electron-builder` config
      in [`package.json`](../../package.json:26) and a `dist:mac`
      script mirroring `dist:linux`/`dist:win`; build on a Mac or a
      macOS CI runner (a macOS binary cannot be produced on Linux).
- [ ] Reuse the existing packaged-storage logic unchanged:
      [`resolveUserRoot()`](../../apps/electron/main.js:17) already
      resolves `userData` correctly on macOS
      (`~/Library/Application Support/typoCV/user`), and first-run
      seeding via [`seedDefaultProfileIfNeeded()`](../../apps/electron/main.js:35)
      applies as-is. `printToPDF` PDF export works identically.
- [ ] Publish with an honest Gatekeeper note (right-click → Open for
      first launch; no security settings need to be disabled) and
      `SHA256SUMS.txt`, exactly like the unsigned Windows portable.
- [ ] Verify the full workflow on macOS (edit → save → preview →
      HTML/PDF export, dialog-cancel, invalid input) before
      announcing it — same matrix as the Linux/Windows verification.

## Phase C — Paid gate (defer until audience justifies $99/year)

- [ ] Join the Apple Developer Program; notarize the macOS build
      (Developer ID + `notarytool`, see [`signing.md`](./signing.md))
      so Gatekeeper friction disappears.
- [ ] Capacitor iOS shell mirroring [`android_capacitor.md`](./android_capacitor.md):
      Filesystem/Share adapters, then TestFlight → App Store.
- [ ] Revisit only when macOS/iPhone users are a proven audience;
      until then Phases A+B cover both platforms for $0.

## Necessary features (all phases)

- Shell/storage adapter abstraction: profile read/write, settings
  persistence (see [`settings_menu.md`](./settings_menu.md)), media
  storage, and export targets (native dialog / download / share
  sheet / print) resolved per shell — `core/` never learns which
  shell it is in.
- Settings menu available in every shell (UI, directories/storage,
  defaults, contacts split, privacy, export defaults, about) —
  persisted per device, never written into the CV JSON.
- Offline capability (service worker for PWA; bundled assets for
  Electron/Capacitor) and a visible "update available" path.
- Share/export integration: iOS share sheet and macOS save dialog for
  JSON/HTML/PDF; "open CV file" association (Finder/Files → app) as a
  later Electron/Capacitor extra (PWA uses its file picker).
- Privacy guarantees: HTTPS only, no trackers, profile data never
  leaves the device except by explicit user export/share.
- Test matrix per shell: first-run seeding/empty profile, edit →
  save → reload, HTML/PDF export, dialog-cancel no-op, invalid input,
  PDF-unavailable message, offline relaunch, storage-eviction backup
  prompt (PWA/iOS).

## Open questions

- Hosting provider and domain for the PWA (free tier limits, custom
  domain cost) — decide before Phase A implementation.
- Is browser-print PDF fidelity on iOS/macOS acceptable, or does the
  PWA need a "download HTML, print from desktop" hint?
- How prominently to offer the unsigned macOS sideload vs. steering
  macOS users to the PWA until notarization is funded?

Notes: this plan deliberately reuses the proven seams — schema
([`core/cv_schema.js`](../../core/cv_schema.js:1)), pipeline
([`core/`](../../core/)), shared UI ([`ui/`](../../ui/)), and the
shell-adapter pattern from [`apps/electron/`](../../apps/electron/main.js:1)
and [`android_capacitor.md`](./android_capacitor.md) — so macOS/iPhone
support is new adapters, not new architecture.
