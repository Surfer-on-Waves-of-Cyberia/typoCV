# Plan: Mobile Shell — Android / Capacitor (v1.2.0)

Status: Planned (Phase 7 of the former roadmap, extracted 2026-12-13).

- [ ] Scaffold the Capacitor wrapper around the built Shared Web UI, generate the `android/` project, and verify baseline launch on an Android emulator or device.
- [ ] Implement a mobile storage and file-sharing adapter (Capacitor Filesystem / Share) for persistent profile storage and exporting/sharing JSON and HTML outputs via the native Android share sheet.
- [ ] Adapt the Shared Web UI layout for phone screens (single-column flow with editor/preview switching, larger touch targets, mobile-friendly spacing, typography, and keyboard handling).
- [ ] Test the complete mobile workflow on Android, document APK build and usage steps in `docs/`, and ship `v1.2.0`.

Notes: the shared UI in `ui/` and the platform-agnostic `core/` are
designed to be reused; only the shell/storage/share adapters differ,
mirroring the Electron desktop adapter in `apps/electron/`.
