# Architecture

## Core Principles

- **Platform-agnostic JS core:** Code in `core/` handles schema validation, profile editing, tag and manual item selection, localization/assembly, quality checks, preview/export packaging, and HTML rendering without depending on DOM, filesystem APIs, or heavy runtimes. Production core modules must not use Node filesystem/process APIs or browser globals (see [`docs/agents.md`](./agents.md)).

- **Data isolation:** Local user datasets and generated outputs live in `user/` (git-ignored), separate from the reference schema in `core/cv_schema.js`, the example dataset in `docs/cv_example.json`, layouts in `templates/`, the shared Web UI in `ui/`, and CLI helpers in `scripts/`. Named build presets are stored inside the profile JSON itself (the `presets` key), not in a separate directory.

## Subsystems & Directories

- `core/` — Pure JavaScript modules: `cv_schema.js` (schema), `validate_cv.js`, `editor.js` (immutable profile editing), `selection.js` (visibility/tag/include/exclude), `assembly.js` (localization + presets), `quality_checks.js`, `preview.js`, `export.js`, and `render_html.js`.
- `ui/` — Shared vanilla HTML/CSS/JS Web UI (`index.html` + `app.js`), bundled with Vite for browser module resolution. See [`docs/web_ui_architecture.md`](./web_ui_architecture.md).
- `scripts/` — CLI helpers: `init_user.sh`, `build.sh`, `test.sh`, `edit_cv.js`, and `render_bridge.js`. See [`docs/cli_workflow.md`](./cli_workflow.md).
- `user/` — Local user JSON data (`user/cv.json`) and build artifacts, kept out of version control.
- `templates/` — Seven HTML/CSS layouts, each in German (`_de`) and English (`_en`) variants (14 files), designed for predictable print/PDF output and lightweight web/portfolio views. See [`templates/readme.md`](../templates/readme.md).
- `docs/` — Schema example, selection rules, architecture notes, Web UI contract, and roadmap.

There is no `apps/`, `electron/`, or `presets/` directory in v1.0.0; earlier drafts that referenced them predate the implemented layout above. A desktop Electron shell (roadmap Phase 6) and a Capacitor/Android mobile shell (roadmap Phase 7) are planned post-v1.0.0 and are not yet implemented.

## Runtime & Export Boundaries

- **Web UI:** The Vite dev server (`npm run dev`) serves the project root, so `ui/`, `templates/`, and `user/` are reachable at runtime. The production build (`npm run build:ui`) writes `dist/ui/index.html` plus bundled assets; it does not copy `templates/` or `user/cv.json`, which are fetched at runtime and must be served alongside the build.

- **CLI:** Bash/Node helpers in `scripts/` validate, assemble, render, and optionally generate PDFs (via `weasyprint`) without a browser.

- **Older & constrained devices:** Mobile and low-spec targets should avoid heavy embedded browser runtimes where possible, favoring lightweight UIs and local/system export paths. This remains a design goal for the planned mobile shell, not a shipped v1.0.0 feature.