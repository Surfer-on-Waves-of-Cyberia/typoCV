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
- [x] Keep `presets/` unused at this stage so manual selection stays direct and predictable.

## Phase 2: Templates & First Local Shell (v0.7.0)

- [x] Implement basic HTML renderer for the existing templates
- [ ] Build the HTML/portfolio rendering helper and connect it to lightweight Bash development scripts in `apps/` (or `scripts/`) reading from and writing into `user/`.
- [ ] Adapt 1–2 reliable HTML/CSS layouts in `templates/` (for CV and portfolio) to the assembled data contract.
- [ ] Verify local PDF generation and portfolio output from the same underlying dataset via the Bash dev workflow.

## Phase 3: Multi-Platform (v1.0.0)

- [ ] Build a clean, modern shared web UI (vanilla HTML/CSS/JS) for language selection, tag filtering, `include`/`exclude` overrides, live preview, and export.
- [ ] Wrap the shared UI with Electron for the desktop app on PC, supporting local `user/` file access and local PDF export.
- [ ] Wrap the shared UI with Capacitor for Android, connecting local device storage and file open/share actions.
- [ ] Refine the mobile UI for modern phone screens (touch targets, spacing, readability, export flow) and keep `presets/` deferred until the core workflow is stable.
- [ ] Ship `v1.0` as a local-first release with multiple templates, export, and PC/Android/dev-CLI support without mandatory cloud dependencies.

## Phase 4: Optional Privacy-Aware Cloud & AI Layers

- [ ] Add optional self-hosted sync or personal portfolio hosting without making cloud access mandatory for core usage.
- [ ] Explore privacy-preserving text refinement using open-source models (such as Mistral or Llama) only after client-side redaction of personal data.