# Changelog

Last notable changes to typoCV are documented here.

## typoCV v1.2.0 — UX refinements, auto-persistence, and photo support planning

Detailed changelog of recent updates since v1.1.0 leading up to v1.2.0:

### Downloads
- Linux: `typoCV-1.2.0.AppImage` — `chmod +x` then run, no install needed
- Verify with `SHA256SUMS.txt`

### What's new in v1.2.0
- **UX & Editor improvements:** Relaxed optional field constraints, added friendly error formatting and profile auto-suggestions.
- **ID Display:** Hidden raw timestamp IDs in live filter overview for cleaner UX.
- **Auto-persistence:** Defined global autoSaveProfile helper and auto-persist profile on add, edit, and delete mutations.
- **Education & Rendering:** Harmonized education rendering with experience/projects and fixed address display in templates.
- **Documentation & Planning:** Added comprehensive planning and architecture for adding candidate photos to the CV (`docs/plans/adding_photo.md`) and restructured documentation tiers.

## typoCV v1.1.0 — Desktop shell

First packaged desktop release: Electron shell with native dialogs, local JSON save/import, and HTML/PDF export (printToPDF primary, weasyprint as fallback).

### Downloads
- Linux: `typoCV-1.1.0.AppImage` — `chmod +x` then run, no install needed
- Windows: `typoCV-1.1.0-portable.exe` — run directly (unsigned; SmartScreen may warn)
- Verify with `SHA256SUMS.txt`

### Profile & data

- Packaged runs store the default profile at `<userData>/user/cv.json` (e.g. `~/.config/typocv/user/cv.json` on Linux, `%APPDATA%\typoCV\user\cv.json` on Windows), seeded with a clean empty profile on first launch.
- Dev/source runs (`npm run dev:electron` / `npm run start:electron`) keep using `user/cv.json` in the project root.
- No personal data is bundled in the binaries; `user/` is never shipped.

### What's new in v1.1.0

- Electron desktop shell with secure preload IPC (`contextIsolation: true`, `nodeIntegration: false`), native open/save dialogs, and local JSON save/import.
- Native HTML and PDF export via Electron `printToPDF` (primary, cross-platform), with `weasyprint` only as an optional PATH fallback.
- Packaged standalone binaries via `electron-builder`: Linux AppImage and Windows portable exe (NSIS installer config included, see limitations).
- Full edit → save → preview → HTML/PDF export workflow verified end-to-end in dev and built modes.

### Known limitations

- Binaries are currently **unsigned**: Windows SmartScreen may warn (choose *More info → Run anyway* only for trusted downloads), and the Linux AppImage needs `chmod +x` before first run (on systems without FUSE, use `--appimage-extract-and-run`).
- Windows **NSIS installer is not included** in this release — portable exe only. The installer target builds on a Windows host (or Linux with `wine`).
- macOS build deferred (requires Apple Developer ID signing/notarization).
