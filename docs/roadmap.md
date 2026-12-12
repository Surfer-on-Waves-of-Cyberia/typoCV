# Roadmap

This roadmap outlines the phased development of **typoCV** from the Python prototype (`v0.5.0-proto`) to a local-first JavaScript compiler with lightweight platform shells and optional later layers.

## Phase 1: Schema & Core Selection Engine (v0.6.0)

- [x] Form the documentation layer for future development.
- [x] Finalize the reference schema in [`core/cv_schema.js`](../core/cv_schema.js) and add an example json [`docs/cv_example.json`](./cv_example.json).
- [x] Build the first validator for the schema and test it.
- [x] Configure `.gitignore`.
- [x] Implement default visibility (`visible`) selection.
- [x] Implement optional OR-tag filtering.
- [x] Implement manual per-item `include`/`exclude` overrides.
- [x] Implement localization and final data assembly.

## Phase 2: Templates & First Local Shell (v0.7.0)

- [x] Implement basic HTML renderer for the existing templates
- [x] Build the HTML/portfolio rendering helper and connect it to lightweight Bash development scripts in `scripts/` reading from and writing into `user/`.
- [x] Verify local PDF generation from the same underlying dataset via the Bash dev workflow.
- [x] Detect and adapt other reliable HTML/CSS layouts in `templates/`.
- [x] Generalize renderer to preserve flexibility across many templates.
- [x] For every template, make a German and an English version of it.
- [x] Review the documents and create a ready-to-use instruction on CLI interface.

## Phase 3: Core Profile Data Engine & CLI Editor (v0.8.0)

- [x] Scaffold [`core/editor.js`](../core/editor.js:1) with pure empty-profile initialization (`createEmptyProfile`) aligned with [`core/cv_schema.js`](../core/cv_schema.js:1) and unit tests ([`core/editor.test.js`](../core/editor.test.js:1)).
- [x] Implement immutable `basics` and top-level metadata update helpers in [`core/editor.js`](../core/editor.js:36) (supporting nested/localized fields) with unit tests.
- [x] Implement pure collection item creation (`addItem`) and deletion (`removeItem`) across CV sections (`education`, `experience`, `projects`, `skills`, `languages`) with unique ID checks and unit tests.
- [x] Implement pure collection item updating (`updateItem`) and reordering (`reorderItem`).
- [x] Connect live schema validation from [`core/validate_cv.js`](../core/validate_cv.js:1).
- [x] Expose profile editing and validation workflows through CLI helpers ([`scripts/edit_cv.js`](../scripts/edit_cv.js:1)) with end-to-end integration tests ([`scripts/edit_cv.test.js`](../scripts/edit_cv.test.js:1)) and document CLI usage in [`docs/cli_workflow.md`](./cli_workflow.md:1).

## Phase 4: Assembly Pipeline, Presets & Live Preview (v0.9.0)

- [x] Implement a pure `assembleCv` pipeline in `core/` handling locale selection (`en` / `de`), OR-tag filtering, and per-item `include` / `exclude` overrides without mutating the source profile.
- [x] Define and test precedence rules across `exclude`, `include`, tag filters, and empty filter results with unit tests.
- [x] Wire locale, tag filters, and manual item selection into the CLI / build workflow and connect them to the generalized renderer in `core/render_html.js`.
- [x] Add named build presets (storing locale, OR-tags, and `include`/`exclude` overrides)
- [x] Connect named build presets to the CLI / build script so a target role or market can be assembled in a single command.
- [x] Add pre-export completeness and quality checks on assembled CV data (detecting empty key sections after filtering, missing localized fields for the selected locale, and basic layout/content warnings).
- [x] Add live template preview across localized (`_de` / `_en`) layouts in `templates/` with template and locale switching.
- [x] Connect local HTML and PDF export directly from the preview/assembly workflow, surfacing pre-export warnings and explicit errors with integration/smoke tests.

## Phase 5: Shared Visual UI (v1.0.0)

- [x] Design the state/action contract and layout structure for the shared web UI (vanilla HTML/CSS/JS) over `core/` (`editor`, `assembly`, `preview`, `export`).
- [x] Implement the profile editor and assembly/preset/tag controls in the shared web UI.
- [x] Implement live template/locale preview and HTML/PDF export actions (including quality warnings and error states) in the shared web UI.
- [x] Migrate to Vite to prevent esbuild and importmap failures in Web UI.
- [x] Redesign the buttons, add live previews of tags and IDs.
- [x] Fix Web UI issues (editable links, preview iframe warnings, redundant filters, and initial profile loading, address display).
- [x] Omit empty sections, skill groups, and fields.
- [x] Run regression and smoke checks, update documentation and ship `v1.0.0` as a local-first release.

## Phase 6: Desktop Shell — Electron (`v1.1.0`)

- [x] Scaffold the Electron desktop shell (`apps/electron/`) with secure `main` and `preload` processes (`contextIsolation: true`) to load the built Shared Web UI without altering existing Vite workflows.
- [x] Implement IPC handlers and a desktop storage adapter in the UI for direct reading, writing, and file selection of JSON profiles.
- [x] Add native local HTML and PDF export via Electron `printToPDF` (with optional `weasyprint` fallback, save-dialog integration, and clear error surfacing if no PDF engine is available).
- [x] Verify the Electron desktop build and full workflow end-to-end (edit → local save → preview → PDF export) and document desktop usage in [`docs/desktop.md`](./desktop.md).
- [x] Package standalone desktop binaries for Linux (AppImage) and Windows (NSIS/portable) using electron-builder, decouple writable user storage via `app.getPath('userData')` for packaged runs, and document the binary release workflow.

## Phase 7: Mobile Shell — Android / Capacitor (`v1.2.0`)

- [ ] Scaffold the Capacitor wrapper around the built Shared Web UI, generate the `android/` project, and verify baseline launch on an Android emulator or device.
- [ ] Implement a mobile storage and file-sharing adapter (Capacitor Filesystem / Share) for persistent profile storage and exporting/sharing JSON and HTML outputs via the native Android share sheet.
- [ ] Adapt the Shared Web UI layout for phone screens (single-column flow with editor/preview switching, larger touch targets, mobile-friendly spacing, typography, and keyboard handling).
- [ ] Test the complete mobile workflow on Android, document APK build and usage steps in `docs/`, and ship `v1.2.0`.

## Future / Deferred Ideas

- [ ] Decouple skill categories and template slots from a single IT/media profile by introducing dynamic/generic skill-group rendering and domain-specific presets/templates across different professions.
- [ ] Theme / styling editor (customizable tokens/variables across templates without bloating v0.9.0).
- [ ] Post-assembly visual/layout editor (Canva-like fine adjustments and local tweaks on top of assembled/rendered output before final export).
- [ ] Add optional self-hosted sync or personal portfolio hosting without making cloud access mandatory for core usage.
- [ ] Explore privacy-preserving text refinement using open-source models (such as Mistral or Llama) only after client-side redaction of personal data.