# Plan: Binary Size, Older Devices, and Tauri Evaluation

Status: Evaluation planned (spike before any migration decision).
Extracted from the former `plans/tauri_and_signing.md` on 2026-12-13.
Signing is tracked separately in [`signing.md`](./signing.md).

## Issue

v1.1.0 Electron binaries are ~106–121 MB, conflicting with the
lightweight goal and older-device accessibility. Measured breakdown:
typoCV's own code is tiny (`dist/` ~204 KB, `templates/` ~64 KB,
`app.asar` ~1.4 MB); the weight is the bundled Chromium + Node runtime
(Electron executable alone is 225 MB unpacked, 276 MB unpacked total).

Short-term Electron trims (save ~10–20 MB, not an order of magnitude):
`compression: maximum` for NSIS/AppImage, exclude unused Chromium
locales (keep `en`/`de`), drop `LICENSES.chromium.html`.
Realistic Electron floor: ~80–90 MB.

## Hard constraints

- **Accessible on older devices** (low RAM/CPU, older OS versions).
- **Modern UI must keep working** (shared Vite UI in `ui/` with
  current CSS must render correctly everywhere).
- **PDF export must keep working** with faithful layout (today:
  Electron `printToPDF` in `apps/electron/main.js`).

## What Tauri is

Rust backend + **system** WebView instead of bundled Chromium:
Windows WebView2 (Chromium Evergreen; preinstalled on Windows 11,
bootstrapper needed on Windows 10 — online installer ~2 MB, offline
fixed runtime ~180 MB would defeat the purpose), Linux WebKitGTK
(system library, version varies by distro), macOS WKWebView (system).
Typical binary: ~3–10 MB. The shared frontend (`ui/`, Vite build to
`dist/`) and platform-agnostic `core/` carry over unchanged. Shell
parts to rewrite in Rust: IPC handlers from `apps/electron/main.js`
→ Tauri commands + `tauri-plugin-dialog`/`tauri-plugin-fs` (capability
permissions replacing the narrow preload API in
`apps/electron/preload.js`); `app_data_dir()` replaces
`app.getPath('userData')` (first-run seeding ports directly); the
loopback server is likely unnecessary, but `/templates/` + `/user/`
absolute fetches in `ui/app.js` need re-checking against Tauri's
asset/custom protocol.

## Constraint check: older devices

| Platform | Electron (today) | Tauri |
|---|---|---|
| Windows 11 / 10 (recent) | Works, heavy RAM | Works, light; WebView2 present or bootstrapped |
| Windows 10 old / 8.1 / 7 | Works (newer Electron drops Win7/8) | WebView2 support ends at Win10 for current runtimes; Win7/8.1 effectively unsupported |
| Linux recent distros | Works, self-contained | Works if WebKitGTK present (usually is) |
| Linux old distros (WebKitGTK 2.28-era) | Works, self-contained | Modern CSS gaps; library may be missing/outdated |
| Low-RAM devices (2–4 GB) | Chromium competes for RAM | Shared system WebView is lighter |

Tauri is lighter on *supported* systems but couples us to the OS
WebView version; Electron is heavier but identical everywhere,
including old Linux distros. "Older devices" must be defined
concretely (minimum Windows version? minimum distro/WebKitGTK
version?) before deciding.

## Constraint check: modern UI

- Windows/WebView2: modern Chromium — parity with Electron.
- macOS/WKWebView: modern Safari engine — mostly parity, minor lag.
- Linux/WebKitGTK: the risk. Older WebKitGTK lacks newer CSS
  (`:has()`, container queries, cascade layers, modern flex/grid
  fixes) that the templates in `templates/` may rely on. All 7 layouts
  × 2 locales must be visually regression-tested per WebKitGTK version.

## Constraint check: PDF (the hard part)

Electron's `printToPDF` has **no direct Tauri equivalent**. Options,
ranked by fidelity:

1. **WebView2 `PrintToPdf` (Windows-only, via COM/`ICoreWebView2`)**
   and WebKitGTK print-to-PDF APIs (Linux, version-dependent):
   native, faithful, but platform-specific Rust work and uneven Linux
   availability. macOS WKWebView has no public silent print-to-PDF API
   (print dialog only).
2. **`window.print()` / system print dialog:** user chooses
   "Save as PDF" manually. Zero backend code, worse UX than today's
   silent save-to-path, print CSS fidelity varies (especially WebKitGTK).
3. **Bundled sidecar converter** (`weasyprint`/`wkhtmltopdf`): large,
   fragile on Windows (the reason Electron made it only a fallback in
   Step 3); a headless-Chromium sidecar defeats the size goal.
4. **Pure-Rust PDF generation (`printpdf` crate):** reimplementing
   HTML/CSS rendering for PDF — unacceptable fidelity loss.
5. **JS-side PDF (`html2canvas` + `jsPDF`):** rasterizes DOM to
   images — text becomes pixels, unsearchable. Not acceptable as primary.

PDF fidelity on Tauri is achievable on Windows via WebView2, uncertain
on Linux, dialog-only on macOS. This is the biggest migration risk
and must be spiked first.

## Other options considered

- **Wails (Go + system WebView):** same WebView/PDF constraints, Go rewrite.
- **Neutralino / NW.js:** still Chromium-class runtimes; no size win.
- **Browser/PWA only:** Vite UI is already ~180 KB gzipped, but needs
  hosting and loses native dialogs/`printToPDF`. Complement, not replacement.
- **Stay Electron + sign + trim:** zero rewrite, identical PDF, accept ~100 MB.

## Proposed spike (decision gate)

- [ ] Tauri v2 skeleton reusing existing `dist/` build; port profile
      IPC + dialogs; verify preview rendering of all 14 templates.
- [ ] PDF spike per platform (WebView2 `PrintToPdf`, WebKitGTK
      print-to-PDF on oldest supported distro, macOS fallback);
      compare text extraction + visual diff vs Electron `printToPDF`.
- [ ] Older-device matrix test (oldest target Windows + Linux/WebKitGTK);
      record CSS breakage and RAM vs Electron.
- [ ] Measure binary size, cold-start time, idle RAM on a low-end VM.
- [ ] Migrate only if PDF fidelity passes on all target platforms
      **and** the older-device matrix is acceptable; otherwise stay
      Electron, sign (see [`signing.md`](./signing.md)), and trim.

## Recommendation

Keep Electron v1.1.x for now; run the Tauri spike with explicit
older-device minimums defined by the project owner before committing
to a shell rewrite.
