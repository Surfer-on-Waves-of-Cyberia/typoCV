# Plan: Settings Menu (UI, Directories, Defaults, Contacts, Privacy)

Status: Planned (added 2026-12-13). Cross-platform: the same settings
menu must work in the browser/PWA, Electron desktop, and future mobile
shells ([`android_capacitor.md`](./android_capacitor.md),
[`apple_shells.md`](./apple_shells.md)).

## Core principle: three kinds of data, never conflated

1. **Profile data** — the CV itself, stored in the profile JSON,
   validated against [`core/cv_schema.js`](../../core/cv_schema.js:1),
   and included in exports. Edited in the editor tabs (Basics,
   Experience, …), **not** in Settings.
2. **App settings** — device-local preferences, persisted by the shell
   storage adapter, **never** written into the CV JSON and never
   exported with the CV. Today these exist only as the in-memory
   `appState.settings` object in [`ui/app.js`](../../ui/app.js:10)
   (`locale`, `templateName`, `tags`, `include`, `exclude`, `preset`),
   which is lost on reload except where `locale` is re-derived from
   the profile. The settings menu makes them persistent and explicit.
3. **Session/view state** — the current preview selection (tags,
   include/exclude, preset, template, locale). Settings may remember
   these as *defaults*, but a loaded profile's own values win for that
   profile; per-CV presets stay in the profile.

## Settings sections (necessary features)

### Appearance & UI

- Theme: light / dark / system (editor chrome only — CV templates
  keep their own styling; see the theme-editor overlap in
  [`generic_templates.md`](./generic_templates.md)).
- UI language (`en`/`de`), kept separate from the CV locale.
- Editor density / font size, preview zoom, preview pane shown/hidden.
- Animations and mascot gamification on/off (see
  [`mascot_qa.md`](./mascot_qa.md)); respect the OS "reduce motion"
  preference as the default.

### Defaults for new profiles

- Default CV locale, default template (today hardcoded to
  `swiss_grid` in [`ui/app.js`](../../ui/app.js:12)), default preset.
- Applied through the existing helpers — e.g.
  [`createEmptyProfile()`](../../core/editor.js:11) already accepts a
  locale — so defaults never bypass validation by
  [`validateCv()`](../../core/validate_cv.js:15).

### Directories & storage (shell-dependent, honest per shell)

- **Electron desktop:** profile folder (packaged `userData/user` vs.
  dev `user/`, resolved by [`resolveUserRoot()`](../../apps/electron/main.js:17)),
  default export folder, media/photo folder, backup folder — shown
  read-only where the OS owns the location, with "Open folder" and
  "Choose…" actions via native dialogs. Choosing folders needs new
  narrow IPC methods next to the existing six in
  [`apps/electron/preload.js`](../../apps/electron/preload.js:11);
  `core/` stays untouched.
- **Browser/PWA:** there are no real directories — show where data
  lives instead (browser IndexedDB/local storage), the download
  behavior for exports, and prominent **Export profile backup** /
  **Import profile** actions (the manual backup path, especially
  important where iOS Safari can evict storage; see
  [`apple_shells.md`](./apple_shells.md)).
- **Mobile (Capacitor):** app documents folder via the Filesystem
  adapter, export/share destination, storage usage.
- Common to all: storage usage at a glance, "clear template cache"
  (the in-memory cache in [`ui/app.js`](../../ui/app.js:23)), and
  "reset all settings to defaults" (with confirmation; never deletes
  the profile).

### Export defaults

- Default format (HTML/PDF), filename pattern (today sanitized by
  [`sanitizeSuggestedName()`](../../apps/electron/main.js:366)),
  page size (A4/Letter), PDF engine preference (Electron
  `printToPDF` primary, weasyprint fallback, browser print — see
  [`docs/desktop.md`](../desktop.md)), and whether quality warnings
  block export (strict mode, per
  [`docs/web_ui_architecture.md`](../web_ui_architecture.md) §10).

### Privacy & data safety

- Local-only indicator (what stays on the device, what an export
  contains), autosave on/off (today saving is manual via Save JSON —
  autosave default needs an explicit decision, see Open questions).
- Export/import a full backup (profile + settings), delete local
  profile/settings with confirmation, and a reminder that settings
  are per-device and are not synced (sync stays the separate,
  optional idea in [`self_hosted_sync.md`](./self_hosted_sync.md)).
- No analytics to toggle: there is no tracking in any shell, and
  Settings should say so rather than offer a fake switch.

### Accessibility

- Font scaling, high contrast, visible focus states, keyboard
  shortcut list, and screen-reader labels — shared with the phone
  layout work in [`android_capacitor.md`](./android_capacitor.md) /
  [`apple_shells.md`](./apple_shells.md).

### About

- App version (from [`package.json`](../../package.json:3)), shell
  detection (browser / Electron dev / Electron packaged / Capacitor),
  data-location summary, third-party licenses (Electron, Vite, ajv),
  and links to the contributor docs and changelog.

## Technical approach

- [ ] Define a settings schema + defaults in `ui/` (app settings are
      a shell/UI concern; `core/` must stay platform-agnostic and
      must not learn about settings). Invalid/corrupt settings fall
      back to defaults without touching the profile.
- [ ] Persist through the per-shell storage adapter: a settings file
      next to the profile in the Electron `userRoot` (new narrow IPC
      read/write methods returning the usual `{ok}` contract),
      IndexedDB/local storage in the browser/PWA, Capacitor
      Filesystem on mobile — one adapter interface, three backends.
- [ ] Add a gear button to the toolbar in
      [`ui/index.html`](../../ui/index.html:247) opening a Settings
      panel/modal with the sections above; changes apply immediately,
      with Save / Reset-to-defaults and a dirty indicator.
- [ ] Migrate `appState.settings`: `locale`/`templateName`/`preset`
      become remembered defaults (profile values still win on load);
      `tags`/`include`/`exclude` remain session preview state unless
      the user pins them as defaults — document the decision.
- [ ] Tests per shell: settings round-trip (save → reload → same
      values), defaults applied to a new profile, reset restores
      defaults, corrupt settings file falls back safely, dialog-cancel
      is a no-op, and the profile JSON is byte-identical before/after
      a settings-only change.
- [ ] Document the finished menu in `docs/` (user summary in
      [`docs/desktop.md`](../desktop.md) /
      [`docs/web_ui_architecture.md`](../web_ui_architecture.md));
      customer-facing summary in the root `readme.md` only once shipped.

## Non-goals

- No settings inside the CV JSON or exports; no cloud sync of
  settings; no accounts.
- No fake directory pickers in browser/PWA shells — explain the real
  storage model instead.
- No address-book/contacts feature; "contacts" here means CV contact
  defaults (Basics tab owns the data) and project support contacts
  (About section).

## Open questions

- Settings file name/location per shell, and should settings travel
  with an exported backup or stay device-only by definition?
- Autosave: on by default (safer against data loss) or off (never
  surprise-overwrite the user's file)? Manual Save JSON is today's
  contract.
- Theme scope: editor only, or should a future theme editor
  ([`generic_templates.md`](./generic_templates.md)) also restyle the
  CV templates themselves?

Notes: this plan reuses the proven seams — profile schema
([`core/cv_schema.js`](../../core/cv_schema.js:1)), the shell-adapter
pattern from [`apps/electron/preload.js`](../../apps/electron/preload.js:11),
and the storage adapters planned in [`apple_shells.md`](./apple_shells.md)
and [`android_capacitor.md`](./android_capacitor.md) — so the settings
menu ships in every shell without touching `core/`.
