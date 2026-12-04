# Roadmap

This roadmap outlines the phased development of **typoCV** from the Python prototype (`v0.5.0-proto`) to a local-first JavaScript compiler with lightweight platform shells and optional later layers.

## Phase 1: Schema & Core Selection Engine (v0.6.0)

- [x] Form the documentation layer for future development.
- [x] Finalize the reference schema in [`core/cv_schema.js`](../core/cv_schema.js) and add an example json [`docs/cv_example.json`](./cv_example.json).
- [x] Build the first validator for the schema and test it.
- [ ] Configure `.gitignore` and local `user/` directory structure so local data and outputs stay isolated.
- [ ] Implement the schema validation module in `core/`.
- [ ] Implement default visibility (`visible`) selection in `core/`.
- [ ] Implement optional OR-tag filtering in `core/`.
- [ ] Implement manual per-item include/exclude overrides in `core/`.
- [ ] Implement localization and data assembly for templates and portfolio views in `core/`.
- [ ] Keep `presets/` unused at this stage so manual selection stays direct and predictable.

## Phase 2: Templates & First Local Shell (v0.7.0)

- [ ] Build 3-5 reliable HTML/CSS layouts in `templates/` suitable for local print/PDF export and clean web/portfolio rendering.
- [ ] Connect `core/` to a first lightweight wrapper in `apps/` reading from and writing into `user/`.
- [ ] Verify local PDF generation and portfolio output from the same underlying dataset.

## Phase 3: Multi-Platform (v1.0.0)

- [ ] Expand `apps/` across desktop and mobile targets while respecting runtime boundaries for older or low-resource devices.
- [ ] Introduce reusable presets in `presets/` once the core workflow is stable.
- [ ] Ship `v1.0` as a local-first release with multiple templates, export, and multi-platform support without mandatory cloud dependencies.

## Phase 4: Optional Privacy-Aware Cloud & AI Layers

- [ ] Add optional self-hosted sync or personal portfolio hosting without making cloud access mandatory for core usage.
- [ ] Explore privacy-preserving text refinement using open-source models (such as Mistral or Llama) only after client-side redaction of personal data.