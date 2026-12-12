# typoCV

A lightweight, data-sovereign resume and portfolio compiler that separates structured career data from layout and presentation. Built around a clean JavaScript core so the same data and selection engine can run locally on desktop and mobile devices without heavy runtimes or mandatory cloud dependencies.

## Overview

- **Single Source of Truth:** Store education, experience, projects, skills, and achievements once in a structured JSON dataset (reference schema in [`core/cv_schema.js`](./core/cv_schema.js), example dataset in [`docs/cv_example.json`](./docs/cv_example.json)) with stable IDs, tags, and visibility flags.

- **Local-First & Isolated:** Keep personal data in `user/` offline on the user's device, cleanly separated from templates, presets, rendering logic, and platform shells. Detailed design and runtime boundaries live in [`docs/architecture.md`](./docs/architecture.md).

## Tech Stack (v1.0.0)

- **Core Logic & Scripting:** Vanilla **JavaScript** ES modules in [`core/`](./core/cv_schema.js) — schema validation (via `ajv`), selection, assembly, preview, quality checks, and export. The core stays platform-agnostic: no Node filesystem/process APIs and no DOM/browser globals in production modules.

- **Web UI:** Shared vanilla HTML/CSS/JS editor in [`ui/index.html`](./ui/index.html) and [`ui/app.js`](./ui/app.js), bundled with Vite ([`vite.config.js`](./vite.config.js)). See [`docs/web_ui_architecture.md`](./docs/web_ui_architecture.md) and [`docs/web_ui_contract.md`](./docs/web_ui_contract.md).

- **Desktop Shell:** Electron desktop app in [`apps/electron/main.js`](./apps/electron/main.js) with secure preload IPC, native dialogs, and [`printToPDF()`](./apps/electron/main.js:443) PDF export — see [`docs/desktop.md`](./docs/desktop.md). Mobile (Capacitor/Android) is planned post-v1.1.0 — see [`docs/roadmap.md`](./docs/roadmap.md).

- **Templates & Document Export:** Seven HTML/CSS layouts in [`templates/swiss_grid_en.html`](./templates/swiss_grid_en.html), each in German (`_de`) and English (`_en`) variants (14 files total). HTML output is generated locally; PDF output is generated via `weasyprint` through the CLI render bridge.

- **Storage:** Local JSON storage in `user/cv.json` (git-ignored) by default; optional self-hosted server later for account sync and paid portfolio hosting.

- **Optional AI Layer (Later Stage):** Privacy-aware text refinement using open-source models (such as Mistral or Llama) only after client-side redaction of personal identifiers. Deferred — not part of v1.0.0.

## Features

- **Structured Career Database:** Maintain a single JSON source of truth across career sections with tags (`#backend`, `#design`, `#management`, etc.) and visibility controls.

- **Fast Manual Assembly:** Filter and assemble tailored CVs from one dataset by selecting relevant tags, target roles, or specific items, including a fast workflow for urgent applications. Named presets stored in the profile (`presets` key) capture locale, tags, and include/exclude overrides for repeatable builds.

- **Visual Web Editor:** Edit basics (including address and label/URL links), experience, education, projects, and skills in [`ui/index.html`](./ui/index.html); switch template and locale (`en`/`de`) with a live preview, live tag/ID filters, and a quality banner. Import, export, and save profile JSON, and export rendered HTML from the browser.

- **Portfolio & Multi-Format Output:** Generate clean HTML locally and PDFs via `weasyprint` (CLI `--pdf` flag) without paywalls, and derive minimal web/portfolio views from the same underlying data.

## Quick CLI Usage

Get started with local CV generation and PDF compilation:
```bash
# Initialize local user dataset
./scripts/init_user.sh

# Build a specific template with PDF export (requires weasyprint)
./scripts/build.sh --template swiss_grid_en --pdf

# Run tests and smoke-build all 14 localized templates (HTML)
./scripts/test.sh

# Run the core unit test suite only
npm test
```
For complete details on supported flags, tags, manual overrides, and output paths, see [`docs/cli_workflow.md`](./docs/cli_workflow.md).

## Quick Web UI Usage

```bash
# Install dependencies (once)
npm install

# Start the Vite development server (opens /ui/index.html)
npm run dev

# Production build into dist/ui/index.html
npm run build:ui
```

The Web UI loads the profile from `user/cv.json` and the selected template from `templates/` at runtime, so serve the project from its root (as the Vite dev server does) or keep those files alongside the production build. If a template cannot be fetched, the UI falls back to a minimal built-in template. See [`docs/web_ui_architecture.md`](./docs/web_ui_architecture.md) for details.

## Quick Desktop Usage

```bash
# Install dependencies (once)
npm install

# Development: Vite on :5173 in one terminal, Electron in another
npm run dev
npm run dev:electron

# Built UI via the loopback server
npm run build:ui
npm run start:electron
```

The desktop app loads `user/cv.json` by default, saves/imports profile JSON through native dialogs, and exports HTML/PDF locally (Electron [`printToPDF()`](./apps/electron/main.js:443) primary; `weasyprint` only as an optional PATH fallback). See [`docs/desktop.md`](./docs/desktop.md) for the full workflow, security model, and troubleshooting.

Packaged standalone binaries (no Node.js needed) are built with electron-builder:

```bash
npm run dist:linux   # Linux AppImage -> release/typoCV-1.1.0.AppImage (chmod +x, then run)
npm run dist:win     # Windows NSIS installer + portable exe -> release/
```

Packaged runs store the default profile under Electron's `userData` directory (`<userData>/user/cv.json`, seeded clean on first launch) instead of the project `user/` folder. Binaries are currently unsigned — see [`docs/desktop.md`](./docs/desktop.md) for SmartScreen/AppImage notes.

## Project Structure

```text
typoCV/
├── core/            # Platform-agnostic JS core: schema, selection, assembly, preview, quality checks, export, HTML rendering
├── ui/              # Shared vanilla HTML/CSS/JS Web UI (Vite entry: ui/index.html)
├── apps/electron/   # Electron desktop shell (main/preload, loopback server for built UI)
├── scripts/         # CLI helpers: init_user.sh, build.sh, test.sh, edit_cv.js, render_bridge.js
├── templates/       # Seven HTML/CSS layouts, each in _de and _en variants (14 files)
├── user/            # User CV data (local/git-ignored) & outputs
└── docs/            # Architecture notes, roadmap, and design decisions
```

Named build presets are stored inside the profile JSON (`presets` key in `user/cv.json`), not in a separate directory.

## Version History

- [x] `v0.5.0-proto` - Python Prototype with AI-generated Templates
- [x] `v0.6.0` - Schema & core selection engine
- [x] `v0.7.0` - Templates & first local (CLI) shell, German and English variants
- [x] `v0.8.0` - Core profile data engine & CLI editor
- [x] `v0.9.0` - Assembly pipeline, presets & live preview
- [x] `v1.0.0` - Shared visual Web UI, Vite build, regression/smoke-verified local-first release
- [x] `v1.1.0` - Electron desktop shell (native dialogs, local save, HTML/PDF export) + packaged Linux AppImage / Windows binaries via electron-builder
