# Plans

Separate **contributor** plan documents for future / deferred work. (Owner-only trajectory, monetization, and popularization planning lives in gitignored `private/` — never commit it; customer-facing promises live only in the root `readme.md`.) Each topic lives in
its own file here (the former monolithic `docs/roadmap.md` and the
top-level `plans/` folder were retired on 2026-12-13 after Phase 6
shipped in v1.1.0; completed-phase history is in git history and
[`CHANGELOG.md`](../../CHANGELOG.md); the owner's personal trajectory
notes live in gitignored `private/`).

- [`signing.md`](./signing.md) — code signing for Windows/macOS binaries (SmartScreen/Gatekeeper).
- [`tauri_evaluation.md`](./tauri_evaluation.md) — binary size, older devices, and evaluating Tauri vs Electron (modern UI + PDF constraints).
- [`android_capacitor.md`](./android_capacitor.md) — Phase 7 mobile shell (Android/Capacitor, v1.2.0).
- [`generic_templates.md`](./generic_templates.md) — decouple templates/skills from a single IT/media profile; theme/styling editor.
- [`visual_editor.md`](./visual_editor.md) — post-assembly visual/layout editor.
- [`self_hosted_sync.md`](./self_hosted_sync.md) — optional self-hosted sync / portfolio hosting.
- [`ai_refinement.md`](./ai_refinement.md) — privacy-preserving AI text refinement (deferred).
- [`mascot_qa.md`](./mascot_qa.md) — mascot guide: gamified Q&A that builds the CV JSON (no AI in v1).
- [`apple_shells.md`](./apple_shells.md) — free macOS/iPhone shells with no paid license at start (PWA-first, unsigned Electron sideload, paid Capacitor/notarization deferred).
- [`settings_menu.md`](./settings_menu.md) — cross-platform settings menu: UI, directories/storage, new-profile defaults, contacts split, privacy, export defaults, about.

Branch workflow: `main` is the stable release branch (tags like
`v1.1.0` are cut from it); `develop` is the integration branch for
unstable/in-progress features. Work lands on `develop` first and is
merged to `main` only when stable and verified.
