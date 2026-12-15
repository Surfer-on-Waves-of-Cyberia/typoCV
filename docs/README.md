# Documentation Index — Contributors & Developers

> **Audience tiers:** this `docs/` folder is for **contributors/developers** — not needed by end users. Customers get only the root [`readme.md`](../readme.md) (brief idea, images, download & usage). Owner-only material (development trajectory, monetization, popularization) lives in the gitignored `private/` folder and is never committed.

Start here. This page tells you **which document to read for which job**, in what order. For the system picture itself, read [`docs/architecture.md`](./architecture.md) first — everything else hangs off it.

## Guided reading paths

### 1. "I just joined — explain the project" (≈20 minutes)

0. [`docs/developer_onboarding.md`](./developer_onboarding.md) — **start here if you know none of the stack**: tech explained from scratch, why each architecture decision was made, the folder map, the three contracts, setup, and first-change checklist.
1. [`readme.md`](../readme.md) — customer-facing overview: the idea, features, download & brief get-started.
2. [`docs/architecture.md`](./architecture.md) — layers, data flow, module map, glossary. **The** onboarding document.
3. [`docs/cv_example.json`](./cv_example.json) — a real profile shape; skim its sections (`basics`, `experience`, `skills`, `presets`).

### 2. "I want to run / build a CV" (user path)

1. [`docs/cli_workflow.md`](./cli_workflow.md) — CLI: init, edit, build all 14 templates, optional PDF.
2. [`docs/desktop.md`](./desktop.md) — Electron desktop: dev mode, built mode, packaged binaries, troubleshooting.
3. [`docs/architecture.md`](./architecture.md) §3.1 — why an item appears or not (tags, include/exclude, visibility).

### 3. "I want to change the editor UI"

1. [`docs/architecture.md`](./architecture.md) §3–5 — data flow and runtime modes.
2. [`docs/web_ui_architecture.md`](./web_ui_architecture.md) — shipped UI behavior, `appState`, Vite build.
3. Same document, §9–10 — the action→core mapping table and error/warning contract (merged from the former Phase 5 contract doc).

### 4. "I want to change the core engine"

1. [`docs/architecture.md`](./architecture.md) §4 — module map.
2. [`docs/architecture.md`](./architecture.md) §3.1 — selection precedence rules.
3. [`docs/agents.md`](./agents.md) — invariants (platform-agnostic, immutable, `user/` isolation) and verification rules. Read before editing `core/`.

### 5. "I want to work on desktop / packaging / future features"

1. [`docs/desktop.md`](./desktop.md) — shipped Electron shell and binaries.
2. [`docs/plans/README.md`](./plans/README.md) — index of future-work plans (signing, Tauri evaluation, Android, generic templates, visual editor, sync, AI, mascot Q&A, free Apple shells, settings menu). Each topic is its own document; there is no monolithic roadmap anymore.
3. [`CHANGELOG.md`](../CHANGELOG.md) — v1.1.0 downloads and known limitations (root, customer tier).

## Document map

| Document | What it covers | Status |
|---|---|---|
| [`readme.md`](../readme.md) | **Customer tier:** idea, benefits, screenshots slot, download & brief usage, privacy promise | Current (v1.1.0) |
| [`docs/developer_onboarding.md`](./developer_onboarding.md) | Zero-assumptions intro: stack from scratch, decision rationale, folder map, 3 contracts, traces, setup, self-check | Current (v1.1.0) |
| [`docs/architecture.md`](./architecture.md) | Layers, data flow, module map, runtime modes, invariants, glossary | Current (v1.1.0) |
| [`docs/desktop.md`](./desktop.md) | Electron usage, security model, PDF engines, packaged binaries, troubleshooting | Current (v1.1.0) |
| [`docs/cli_workflow.md`](./cli_workflow.md) | `scripts/` reference: flags, templates, paths, examples | Current |
| [`docs/web_ui_architecture.md`](./web_ui_architecture.md) | Shipped Web UI + Vite build, action→core mapping (§9), error contract (§10), Electron notes | Current |
| [`CHANGELOG.md`](../CHANGELOG.md) | Release notes: downloads, what's new, known limitations (root, customer tier) | Current |
| [`docs/agents.md`](./agents.md) | Contributor/agent rules: scope, verification, git | Current |
| [`docs/cv_example.json`](./cv_example.json) | Example profile dataset (copied to `user/cv.json` by init scripts) | Reference data |
| [`templates/readme.md`](../templates/readme.md) | The 7 layouts × 2 locales and placeholder conventions | Current |
| [`docs/plans/`](./plans/README.md) | Future/deferred work, one topic per file | Plans, not shipped features |

## Conventions

- **Current truth wins:** if a guide and the code disagree, the code in [`core/`](../core/), [`ui/app.js`](../ui/app.js), and [`apps/electron/main.js`](../apps/electron/main.js) is authoritative — then fix the guide in the same change.
- **Merged docs:** the former Phase 5 contract (`web_ui_contract.md`) and selection rules (`selection_and_tags.md`) were merged into [`docs/web_ui_architecture.md`](./web_ui_architecture.md) §9–10 and [`docs/architecture.md`](./architecture.md) §3.1 respectively; git history preserves the originals.
- **Plans are not promises:** everything under [`docs/plans/`](./plans/README.md) is deferred/future work with its own decision gates.
- **Branches:** `main` = stable releases, `develop` = integration for unstable work (see [`docs/plans/README.md`](./plans/README.md)).
