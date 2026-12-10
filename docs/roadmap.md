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
- [x] Build the HTML/portfolio rendering helper and connect it to lightweight Bash development scripts in `apps/` (or `scripts/`) reading from and writing into `user/`.
- [x] Verify local PDF generation from the same underlying dataset via the Bash dev workflow.
- [x] Detect and adapt other reliable HTML/CSS layouts in `templates/`.
- [x] Generalize renderer to preserve flexibility across many templates.
- [x] For every template, make a German and an English version of it.
- [x] Review the documents and create a ready-to-use instruction on CLI interface.

## Phase 3: Core Profile Data Engine & CLI Editor (v0.8.0)

- [x] Scaffold [`core/editor.js`](core/editor.js:1) with pure empty-profile initialization (`createEmptyProfile`) aligned with [`core/cv_schema.js`](core/cv_schema.js:1) and unit tests (`core/editor.test.js:1`).
- [x] Implement immutable `basics` and top-level metadata update helpers in [`core/editor.js`](core/editor.js:36) (supporting nested/localized fields) with unit tests.
- [x] Implement pure collection item creation (`addItem`) and deletion (`removeItem`) across CV sections (`education`, `experience`, `projects`, `skills`, `languages`) with unique ID checks and unit tests.
- [x] Implement pure collection item updating (`updateItem`) and reordering (`reorderItem`).
- [x] Connect live schema validation from [`core/validate_cv.js`](core/validate_cv.js:1).
- [x] Expose profile editing and validation workflows through CLI helpers (`scripts/edit_cv.js:1`) with end-to-end integration tests (`scripts/edit_cv.test.js:1`) and document CLI usage in [`docs/cli_workflow.md`](docs/cli_workflow.md:1).

## Phase 4: Assembly Pipeline, Live Preview & Export (v0.9.0)

- [ ] Connect profile editing, locale switching, OR-tag filtering, and manual per-item `include`/`exclude` overrides into a unified local assembly pipeline.
- [ ] Add live template preview across all localized (`_de` / `_en`) layouts in `templates/` using the generalized renderer in `core/render_html.js`.
- [ ] Connect local HTML and PDF export directly from the preview and assembly workflow.

## Phase 5: Shared Visual UI, Multi-Platform Shells & Release (v1.0.0)

- [ ] Build a clean, modern shared web UI (vanilla HTML/CSS/JS) on top of the `core/` editor, assembly, preview, and export engines.
- [ ] Wrap the shared UI with Electron for the desktop app on PC, supporting local `user/` file access and local PDF export.
- [ ] Wrap the shared UI with Capacitor for Android, connecting local device storage and file open/share actions.
- [ ] Refine the mobile UI for modern phone screens (touch targets, spacing, readability, export flow) and keep `presets/` deferred until the core workflow is stable.
- [ ] Ship `v1.0.0` as a local-first release with multiple templates, profile editing, export, and PC/Android/dev-CLI support without mandatory cloud dependencies.

## Phase 6: Optional Privacy-Aware Cloud & AI Layers

- [ ] Add optional self-hosted sync or personal portfolio hosting without making cloud access mandatory for core usage.
- [ ] Explore privacy-preserving text refinement using open-source models (such as Mistral or Llama) only after client-side redaction of personal data.
