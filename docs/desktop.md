# Desktop App (Electron)

The desktop shell in [`apps/electron/main.js`](../apps/electron/main.js) runs the same shared Web UI ([`ui/index.html`](../ui/index.html), [`ui/app.js`](../ui/app.js)) as a native window with native save/open dialogs and local file access. All rendering still happens in the shared platform-agnostic core: the renderer produces the HTML string via [`exportCv()`](../core/export.js:27) and the main process only writes files and generates PDFs. The main process never re-implements assembly or rendering.

## Prerequisites and install

- Node.js and npm.
- A graphical desktop session for the Electron window.
- Install dependencies once from the project root:

```bash
npm install
```

This installs Vite and Electron (see [`package.json`](../package.json)). No other runtime services are required. `weasyprint` is **not** required for desktop PDF export (see [PDF generation](#pdf-generation)); it is only an optional fallback and is still used by the CLI render bridge in [`scripts/render_bridge.js`](../scripts/render_bridge.js:159).

## Development mode: `npm run dev:electron`

The Electron dev script does not start Vite itself, so run both processes:

```bash
# Terminal 1: Vite dev server on http://localhost:5173
npm run dev

# Terminal 2: Electron window loading the Vite UI
npm run dev:electron
```

[`npm run dev:electron`](../package.json:10) sets `ELECTRON_DEV_URL=http://localhost:5173/ui/index.html` and launches [`apps/electron/main.js`](../apps/electron/main.js) with `--no-sandbox`. In this mode the main process loads the Vite URL directly and does not start the loopback static server. UI changes are served by Vite as usual.

## Built mode: `npm run build:ui` + `npm run start:electron`

```bash
npm run build:ui
npm run start:electron
```

[`npm run build:ui`](../package.json:9) bundles the UI into `dist/` (entry `dist/ui/index.html`). [`npm run start:electron`](../package.json:11) launches the same main process without a dev URL. Because the UI fetches absolute paths such as `/templates/*.html` and `/user/cv.json` — which do not work under `file://` — the main process then starts a loopback static server in [`startStaticServer()`](../apps/electron/main.js:115): bound to `127.0.0.1` on an ephemeral port, `GET`/`HEAD` only, with path-traversal checks, serving `dist/` plus `templates/` and `user/`. The window loads `http://127.0.0.1:<port>/ui/index.html` from that server.

## Workflow: edit → save → preview → export

1. **Launch.** The profile is loaded automatically (see [default profile location](#default-profile-location-and-user-chosen-paths)).
2. **Edit.** Change fields in the editor (basics, experience, education, projects, skills, filters/tags). The live preview iframe re-renders on every input; a correctly rendered preview contains no raw `{{...}}` placeholders.
3. **Save JSON.** Click **Save JSON**. A native save dialog opens (suggested name `<fullName>_profile.json` in `user/`). Confirming writes the current profile to the chosen `.json` path via the `profile:write` IPC handler, reads it back to validate it, reloads it into the editor, and shows a success alert.
4. **Import JSON.** Click **Import JSON** to open a `.json` file through the native open dialog; the chosen profile replaces the current one and the preview re-renders.
5. **Export HTML.** Click **Export HTML**. The rendered HTML (from [`exportCv()`](../core/export.js:27)) is written to the `.html` path chosen in the native save dialog.
6. **Export PDF.** Click **Export PDF**. The same rendered HTML is converted to PDF (see [PDF generation](#pdf-generation)) and written to the chosen `.pdf` path.

Cancelling any native dialog is a silent no-op: no file is written, no alert is shown, and the current profile and preview are left untouched. Failures (for example an unwritable path) show a clear alert and likewise keep the current profile untouched. The separate **Export JSON** button keeps its browser behaviour (Blob download) in all modes.

## Default profile location and user-chosen paths

- **Default profile (dev/source runs):** `user/cv.json` in the project root ([`DEFAULT_PROFILE_PATH`](../apps/electron/main.js:29)). On startup the UI reads this file through the `profile:read` IPC handler. `user/` holds personal data locally and is git-ignored; never commit personal files from it.
- **Default profile (packaged runs):** `<userData>/user/cv.json`, where `<userData>` is Electron's [`app.getPath('userData')`](../apps/electron/main.js:17) (for example `~/.config/typocv/` on Linux, `%APPDATA%\typoCV\` on Windows). Packaged `dist/` and `templates/` are read-only inside the bundle, so writable storage is decoupled via [`resolveUserRoot()`](../apps/electron/main.js:17) when `app.isPackaged` is true. On first packaged launch the app seeds a clean empty profile (`Your Name`, empty sections — mirroring [`createEmptyProfile()`](../core/editor.js:11)) if no `cv.json` exists there yet; it never ships or reads the developer's `user/cv.json`.
- **Save JSON:** the save dialog defaults to `user/<fullName>_profile.json`, but any `.json` path may be chosen. The main process validates that explicit paths are non-empty strings ending in `.json`.
- **Import JSON:** the open dialog defaults to `user/cv.json` and filters to `.json` files.
- **Export HTML/PDF:** the save dialogs default to `user/cv_<template>_<locale>.html` / `.pdf` (the artifact filenames from [`exportCv()`](../core/export.js:45)) and filter to `.html` / `.pdf` respectively; the expected extension is appended if the typed name has none.

## Security model

- The window is created with [`contextIsolation: true`](../apps/electron/main.js:169) and [`nodeIntegration: false`](../apps/electron/main.js:170).
- The renderer only receives the narrow preload API in [`apps/electron/preload.js`](../apps/electron/preload.js:11): `readProfile`, `writeProfile`, `openProfileDialog`, `saveProfileDialog`, `exportHtml`, and `exportPdf` (plus the platform string). Raw `fs`, `ipcRenderer`, `child_process`, `require`, and `process` are never exposed to the renderer.
- All filesystem access, dialogs, and PDF generation happen in the main process ([`apps/electron/main.js`](../apps/electron/main.js)). Handlers validate paths, extensions, and HTML input and return `{ ok: true, ... }`, `{ ok: true, cancelled: true }`, or `{ ok: false, error }` instead of throwing to the renderer.
- The built-mode loopback server binds only to `127.0.0.1`, serves only `GET`/`HEAD`, and rejects path traversal outside `dist/`, `templates/`, and `user/`.
- [`core/`](../core/export.js) stays platform-agnostic: no `node:fs`, `node:child_process`, `process`, or `window` in core modules.

## PDF generation

Desktop PDF export uses Electron's built-in Chromium [`printToPDF()`](../apps/electron/main.js:443) as the **primary, cross-platform engine**: the rendered HTML is written to a temporary file, loaded in a hidden window, and printed to an A4 PDF with backgrounds. This needs no external dependencies and behaves the same on Linux, Windows, and macOS.

`weasyprint` is only an **optional fallback**: if `printToPDF` fails and a `weasyprint` executable is already on `PATH`, the same CLI invocation as [`scripts/render_bridge.js`](../scripts/render_bridge.js:159) is tried ([`generatePdfViaWeasyPrint()`](../apps/electron/main.js:456)). If both engines fail, the UI shows an actionable `PDF export failed: ...` error explaining that the `weasyprint` fallback failed and suggesting to install WeasyPrint (see [`scripts/render_bridge.js`](../scripts/render_bridge.js)) or retry; no PDF file is written and the current profile/preview are kept.

Browser/Vite behaviour without Electron is unchanged: **Export HTML** downloads a Blob, and **Export PDF** shows the notice that PDF rendering is available via the CLI/render bridge with `--pdf`.

## Packaged binaries (Phase 6, Step 5)

Standalone binaries are built with [`electron-builder`](../package.json) (config in the `build` field of [`package.json`](../package.json), `appId: com.typocv.app`, version `1.1.0`). No Node.js or repository clone is needed to run them.

```bash
# Linux AppImage -> release/typoCV-1.1.0.AppImage
npm run dist:linux

# Windows NSIS installer + portable exe -> release/
npm run dist:win
```

Both scripts run [`npm run build:ui`](../package.json:9) first. Artifacts land in `release/` (git-ignored). The bundle is an allowlist — only `apps/electron/main.js`, `apps/electron/preload.js`, `apps/electron/package.json`, `dist/`, `templates/`, and `package.json` (plus production `node_modules`) are packed; `user/` is never included, so personal data cannot ship in a release binary.

- **Linux:** download the AppImage, make it executable, and run it: `chmod +x typoCV-1.1.0.AppImage && ./typoCV-1.1.0.AppImage`. No installation or admin rights required.
- **Windows:** run the NSIS setup (`typoCV Setup 1.1.0.exe`, per-user install, no admin needed) or the portable `typoCV 1.1.0.exe` directly. Binaries are currently **unsigned** (code signing deferred), so Windows SmartScreen may show a warning — choose *More info → Run anyway* only for builds you trust.
- **macOS:** deferred (requires Apple Developer ID signing/notarization).
- **Building Windows installers on Linux** requires `wine` for the NSIS step; without it `electron-builder` fails with `wine process failed ENOENT` (the portable target still builds). On a Windows host, or a Linux host with `wine` installed, `npm run dist:win` builds both targets.
- **Packaged profile location:** see [default profile location](#default-profile-location-and-user-chosen-paths). Save/Import/Export dialogs default to `<userData>/user/` in packaged runs.

## Troubleshooting

- **Cancelling a dialog does nothing.** This is by design: cancel is a silent no-op with no alert, no file, and no profile/preview change.
- **`PDF export failed` / PDF engine unavailable.** `printToPDF` failed and no `weasyprint` was found on `PATH`. Retry the export, or install WeasyPrint and make sure it is on `PATH`, or use the CLI: `node scripts/render_bridge.js --template <template> --locale <locale> --pdf`.
- **Buttons behave like old code in dev mode (stale cache).** Electron's persistent HTTP cache can serve a stale `app.js?v=4` module on first load after [`ui/app.js`](../ui/app.js) changes. Reload ignoring cache (or restart the Electron window) and re-check before concluding there is a defect.
- **`ELECTRON_RUN_AS_NODE` and `--no-sandbox`.** Both npm scripts launch Electron via `env -u ELECTRON_RUN_AS_NODE ... electron --no-sandbox` ([`package.json`](../package.json:10)). Unsetting `ELECTRON_RUN_AS_NODE` matters when the variable is set in the shell or IDE, because Electron would otherwise run as plain Node and no window/IPC would appear. `--no-sandbox` allows the app to start in environments where the Chromium sandbox is unavailable (for example containers or some CI setups); the renderer remains isolated via `contextIsolation` regardless.
- **Built UI missing or blank.** Run `npm run build:ui` first; `npm run start:electron` needs `dist/ui/index.html` to exist.
- **Profile not found on startup.** If `user/cv.json` does not exist, the desktop UI alerts that the profile could not be loaded and starts with an empty profile. Use **Save JSON** and choose `user/cv.json` as the path to create the default profile.
- **AppImage will not start / permission denied.** Run `chmod +x typoCV-1.1.0.AppImage` first. On systems without FUSE, use `./typoCV-1.1.0.AppImage --appimage-extract-and-run`.
- **Windows SmartScreen warning.** The binaries are unsigned (signing deferred for the first public release); verify the download source before choosing *Run anyway*.
- **Packaged app exits immediately with `bad option: --no-sandbox`.** `ELECTRON_RUN_AS_NODE` is set in your shell/IDE, so the binary runs as plain Node. Unset it (`env -u ELECTRON_RUN_AS_NODE ./typoCV-1.1.0.AppImage`) and retry.
- **Wrong-extension errors.** Profile paths must end in `.json`, HTML exports in `.html`, and PDF exports in `.pdf`; the main process rejects other extensions with a clear error and writes nothing.

## Verification status (Phase 6, Step 4)

The full workflow (edit → local save → preview → HTML/PDF export) was verified end-to-end in both modes — `npm run dev:electron` (Vite on `:5173`) and `npm run start:electron` (built UI via the loopback server) — covering: preview without raw `{{...}}`; editing a field, saving to a synthetic temp file via the native save dialog + profile IPC, and re-importing it; HTML export rendering with the edited content; PDF export producing a valid `%PDF-` file whose extracted text contains the edited content; dialog-cancel as a silent no-op; graceful handling of invalid inputs; the PDF-engine-unavailable error path; and unchanged browser/Vite behaviour without Electron. Verification used synthetic temp files only; `user/cv.json` was not modified.

## Verification status (Phase 6, Step 5)

Packaging was verified after the Step 4 regression suite passed again in built mode (48/48, `user/cv.json` md5 unchanged):

- **Linux AppImage built** (`release/typoCV-1.1.0.AppImage`, ~121 MB) via `npm run dist:linux`. The `app.asar` was inspected: it contains only `apps/electron/`, `dist/`, `templates/`, `package.json`, and production `node_modules` — no `user/`, no `cv.json`, and no personal profile data.
- **Packaged smoke test (temp `HOME`):** both the unpacked binary and the AppImage (`--appimage-extract-and-run`) stayed alive, loaded the built UI via the loopback server, and seeded a clean profile at `<userData>/user/cv.json` (`Your Name`, empty sections) on first run.
- **Windows:** the portable exe (`release/typoCV 1.1.0.exe`, ~106 MB, PE32) built successfully on Linux and `win-unpacked` packaged with the same clean asar contents. The NSIS installer target could not complete in this Linux environment because `wine` is not installed (`wine process failed ENOENT`); its config is in place and it builds on a Windows host (or Linux with `wine`). No incomplete NSIS stub is shipped.
- **Signing:** deferred — see the SmartScreen note above.
