# Plan: Generic Templates & Theme Editor

Status: Deferred (extracted from the former roadmap's
"Future / Deferred Ideas" on 2026-12-13).

- [ ] Decouple skill categories and template slots from a single IT/media profile by introducing dynamic/generic skill-group rendering and domain-specific presets/templates across different professions.
- [ ] Theme / styling editor (customizable tokens/variables across templates without bloating v0.9.0).

Notes: today the 7 layouts in `templates/` (× `_de`/`_en`) and the
skill-group rendering in `core/` assume an IT/media profile. This plan
covers making skill groups, template slots, and visual tokens
data-driven so other professions can reuse the same engine.
