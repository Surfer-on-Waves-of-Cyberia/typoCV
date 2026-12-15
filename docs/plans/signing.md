# Plan: Code Signing for Desktop Binaries

Status: Planned (needed for non-technical Windows/macOS users).
Extracted from the former `plans/tauri_and_signing.md` on 2026-12-13;
signing is independent of the Electron-vs-Tauri shell decision in
[`tauri_evaluation.md`](./tauri_evaluation.md).

## Issue

v1.1.0 binaries are unsigned. Windows SmartScreen shows
"Windows protected your PC" for unsigned downloads; users must click
*More info → Run anyway*. They do not need to deactivate
Defender/antivirus, but many non-technical users will not click
through. macOS Gatekeeper has the equivalent quarantine problem.

## How signing works

A code-signing certificate proves publisher identity + binary
integrity. `electron-builder` (and Tauri's bundler) sign automatically
via `signtool` on Windows / `codesign` + `notarytool` on macOS when a
certificate is configured. Two distinct layers:

- **OS code signing** — SmartScreen/Gatekeeper trust. This is the blocker.
- **Updater signing** (Tauri/minisign, electron-updater) — proves update
  packages come from the project. Independent of OS signing.

## Windows options (cheapest first)

| Option | Cost | SmartScreen result | Notes |
|---|---|---|---|
| SignPath Foundation | Free (OSS) | OV-level: reputation builds over downloads | Free code signing for qualifying open-source projects, signs CI builds |
| Azure Trusted Signing | ~$10/month | Instant trust (Microsoft signs) | Identity verification required; cloud HSM, no token |
| OV certificate | ~$200–400/year | Reputation builds over time | Sectigo/DigiCert/SSL.com; hardware token or cloud since 2023 rules |
| EV certificate | ~$300–500/year | Instant trust | Hardware token; increasingly replaced by Azure Trusted Signing |

With `electron-builder`: set `WIN_CSC_LINK` + `WIN_CSC_KEY_PASSWORD`
(or `build.win.certificateFile`/`certificatePassword` in
`package.json`) and signing + timestamping happen during
`npm run dist:win`. No code changes needed in `apps/electron/main.js`.

## macOS (deferred)

Apple Developer ID ($99/year) + notarization via `notarytool`.
Without it, Gatekeeper quarantines downloaded apps.

## Linux

No central gatekeeper. Trust = `SHA256SUMS.txt` checksums (already
published with releases) + optional GPG signing of the AppImage.
Desktops do not enforce it; `chmod +x` is the main friction.

## Recommendation / next steps

- [ ] Apply to SignPath Foundation (free, OSS-appropriate).
- [ ] Fall back to Azure Trusted Signing if instant SmartScreen trust
      is required for non-technical users.
- [ ] Wire certificate env vars into the release build
      (`WIN_CSC_LINK`/`WIN_CSC_KEY_PASSWORD`) and verify a signed
      Windows build clears SmartScreen on a clean VM.
- [ ] Decide macOS Developer ID only when a macOS build is planned.
