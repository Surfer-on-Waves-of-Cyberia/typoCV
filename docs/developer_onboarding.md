# Developer Onboarding — Start Here (No Prior Knowledge Assumed)

> **Who this is for:** a developer joining typoCV who may know *none* of its stack or history. Read this top to bottom (≈15 minutes), run the setup in §6, and you can make a safe first change. Deeper detail lives in [`docs/architecture.md`](./architecture.md); the rules you must follow are in [`docs/agents.md`](./agents.md).

## 1. What typoCV is, in plain words

typoCV turns **one structured file describing a person's career** into a tailored CV (résumé) — as a web page (HTML) or a PDF — in different layouts and languages.

The key idea: **separate the data from the presentation.** The user writes their career story once, in a JSON file. typoCV then *filters* that story (only the jobs/tags relevant to this application), *assembles* the result, and *renders* it through a chosen layout template. Same data, many CVs, zero re-typing.

Everything runs **locally on the user's machine**. There is no server, no account, and no database in the shipped product.

## 2. The tech stack, from scratch

You only need to understand what each tool *does for this project* — not its internals.

| Technology | What it is | What it does here | Where you see it |
|---|---|---|---|
| **JavaScript (ES modules)** | The programming language of the web; `import`/`export` connect files | The entire application logic and UI are plain JavaScript — no TypeScript, no framework | [`core/`](../core/), [`ui/app.js`](../ui/app.js:1) |
| **JSON** | Plain-text structured data (`{ "key": value }`) | The user's profile is one JSON file; it is the product's single source of truth | [`docs/cv_example.json`](./cv_example.json), [`user/cv.json`](../user/cv.json) |
| **Node.js + npm** | JavaScript runtime outside the browser + package manager | Runs the CLI tools and tests; installs the three dev tools below | [`package.json`](../package.json:6) scripts |
| **ajv** | A JSON Schema validator library | Checks that a profile matches the required shape before anything trusts it | [`core/validate_cv.js`](../core/validate_cv.js:15) |
| **Vite** | Dev server + bundler for web apps | Serves the UI during development with live reload, and bundles it for production into [`dist/`](../dist/). Its essential job here: make the `ajv` import work in browsers | [`vite.config.js`](../vite.config.js:4), [`npm run dev`](../package.json:8) |
| **Electron** | Framework that wraps a web UI in a native desktop window (bundled Chromium browser + Node) | The desktop app: same web UI, plus native file dialogs and PDF printing | [`apps/electron/main.js`](../apps/electron/main.js:163) |
| **electron-builder** | Packaging tool for Electron apps | Builds the downloadable Linux AppImage and Windows executables in [`release/`](../release/) | [`package.json`](../package.json:26) `build` field |
| **weasyprint** (optional) | External Python tool that converts HTML to PDF | PDF engine for the CLI only; desktop uses Electron's built-in printer instead | [`scripts/render_bridge.js`](../scripts/render_bridge.js:159) |
| **Bash scripts** | Small shell scripts | Convenience wrappers for init/build/test workflows | [`scripts/`](../scripts/) |

**Deliberately not used:** React/Vue/Angular or any frontend framework, TypeScript, a backend server, a database, CSS frameworks. The UI is hand-written HTML/CSS/JS on purpose — fewer dependencies, nothing to learn beyond the platform. Do not introduce a framework without explicit approval ([`docs/agents.md`](./agents.md)).

## 3. Architecture decisions — and *why*

Every decision below exists to protect one property: **the same core logic must run unchanged in a browser, on the command line, and inside a desktop app.** If you remember the reasons, the rules stop feeling arbitrary.

| Decision | What it means in code | Why |
|---|---|---|
| **Pure, platform-agnostic core** | [`core/`](../core/) modules never touch the filesystem, `process`, or the DOM; they only transform data in → data out | One engine, three shells. A bug fix in `core/` fixes every platform at once |
| **Immutable editing** | Edit helpers return a *new* profile object; inputs are never mutated ([`core/editor.js`](../core/editor.js:11)) | A rejected/invalid edit leaves the last valid profile intact; state changes are traceable |
| **Validate at the boundary** | Every edit/load is checked against [`cvSchema`](../core/cv_schema.js:1) via [`validateCv()`](../core/validate_cv.js:15) | Bad data fails loudly at the door instead of corrupting renders later |
| **Data sovereignty (local-first)** | Personal data lives only in [`user/`](../user/) (git-ignored) or the packaged app's `userData` folder; it is never committed or bundled | Privacy is the product's promise; also keeps contributors' test data synthetic |
| **Thin shells** | Browser UI, CLI, and Electron main process only *transport* (load/save/dialogs/PDF conversion); all decisions live in `core/` | Shells are replaceable (a future Android shell reuses the same UI + core) |
| **Vanilla UI + Vite only as bundler** | [`ui/index.html`](../ui/index.html) + [`ui/app.js`](../ui/app.js:1), no framework | Simplicity and longevity; Vite exists solely so browser modules can import `ajv` |
| **Templates are dumb** | [`templates/`](../templates/) files contain layout + `{{...}}` placeholders only — no logic | Designers can restyle without touching code; the renderer owns all behavior |
| **Presets live inside the profile** | Named builds are a `presets` key in the JSON, not separate files | One file = whole story; copying the file copies everything |
| **Narrow Electron bridge** | The renderer may call exactly six `electronAPI` methods ([`apps/electron/preload.js`](../apps/electron/preload.js:11)); `contextIsolation: true`, `nodeIntegration: false` | A web page must never get raw filesystem/OS access — security by minimal surface |
| **Loopback server for built desktop** | [`startStaticServer()`](../apps/electron/main.js:115) serves [`dist/`](../dist/) + [`templates/`](../templates/) + [`user/`](../user/) on `127.0.0.1` | The UI fetches absolute paths like `/templates/...`, which cannot work from `file://` |
| **Packaged storage split** | Packaged apps are read-only, so the profile moves to `userData` via [`resolveUserRoot()`](../apps/electron/main.js:17), seeded clean on first run | Installed apps cannot write inside their own bundle; dev runs keep using [`user/cv.json`](../user/cv.json) |
| **Electron now, Tauri evaluated later** | Desktop ships on Electron (~100 MB binaries, Chromium bundled) | PDF fidelity and consistent rendering everywhere mattered more than size for v1.1.0; see [`docs/plans/tauri_evaluation.md`](./plans/tauri_evaluation.md) |

## 4. The map: every folder/file, what it owns

Read this table and you know the whole system. "Called by" is your navigation hint when tracing a bug.

| Path | Responsibility (single job) | In → Out | Depends on / called by |
|---|---|---|---|
| [`core/cv_schema.js`](../core/cv_schema.js:1) | Defines the profile's legal shape | — → schema object | Used by [`validateCv()`](../core/validate_cv.js:15) |
| [`core/validate_cv.js`](../core/validate_cv.js:15) | Checks data against the schema | data → `true` or throws with path | Used by editor, CLI, UI loads |
| [`core/editor.js`](../core/editor.js:11) | Creates/edits profiles immutably | profile + change → new validated profile | Called by [`ui/app.js`](../ui/app.js:1), [`scripts/edit_cv.js`](../scripts/edit_cv.js) |
| [`core/selection.js`](../core/selection.js:18) | Decides which items appear (exclude → include → visible → tags) | profile + options → filtered profile | Called by assembly; rules in [`docs/architecture.md`](./architecture.md) §3.1 |
| [`core/assembly.js`](../core/assembly.js:136) | Selection + locale + preset → the exact CV for this build | profile + settings → assembled CV | Called by preview/export/CLI |
| [`core/quality_checks.js`](../core/quality_checks.js:15) | Non-blocking warnings (missing phone, empty section…) | assembled CV → warnings list | Called by [`generatePreview()`](../core/preview.js:27) |
| [`core/render_html.js`](../core/render_html.js:473) | Fills template `{{...}}` placeholders with assembled data | template HTML + assembled CV → final HTML string | Called by preview/export/CLI |
| [`core/preview.js`](../core/preview.js:27) | One-call pipeline for the live preview | profile + settings → `{ html, quality, … }` | Called by [`ui/app.js`](../ui/app.js:1003) on every keystroke |
| [`core/export.js`](../core/export.js:27) | One-call pipeline for export artifacts | profile + settings → `{ html, artifacts }` | Called by UI export buttons, CLI bridge |
| [`templates/`](../templates/) | 7 layouts × `_de`/`_en` = 14 dumb HTML/CSS files | placeholders → styled page | Fetched at runtime by UI/CLI; listed in [`templates/readme.md`](../templates/readme.md) |
| [`ui/index.html`](../ui/index.html) | Page structure: editor tabs, toolbar, preview pane | — → DOM | Entry page for browser, Vite build, Electron |
| [`ui/app.js`](../ui/app.js:1) | UI state + event wiring; delegates *all* logic to `core/` | user input → core calls → DOM/preview updates | The only file a UI change usually touches |
| [`apps/electron/preload.js`](../apps/electron/preload.js:11) | The six-method bridge renderer → main | `window.electronAPI.*` → IPC invoke | Called only by [`ui/app.js`](../ui/app.js:51) when present |
| [`apps/electron/main.js`](../apps/electron/main.js:163) | Desktop main process: window, dialogs, file I/O, loopback server, PDF | IPC requests → files / PDF bytes / `{ ok }` results | Called via preload; never renders |
| [`scripts/render_bridge.js`](../scripts/render_bridge.js:63) | CLI pipeline: read JSON → core export → write HTML (+ PDF) | file + flags → output files | Called by [`scripts/build.sh`](../scripts/build.sh) |
| [`scripts/edit_cv.js`](../scripts/edit_cv.js) | CLI profile editor (validate/init/set/add/update/…) | file + subcommand → validated file | Standalone; uses `core/` like the UI |
| [`scripts/init_user.sh`](../scripts/init_user.sh), [`scripts/build.sh`](../scripts/build.sh), [`scripts/test.sh`](../scripts/test.sh) | Bash wrappers: seed profile, build CVs, run tests + smoke builds | shell → the tools above | Developer convenience only |
| [`user/`](../user/) | **Your local data** — profile, media, outputs. Git-ignored | — | Never commit; tests must use synthetic copies |
| [`docs/`](./README.md) | Contributor documentation (this tier) | — | Start at [`docs/README.md`](./README.md) |
| [`build/`](../build/) | Packaging icons | — → app icon | Used by electron-builder config in [`package.json`](../package.json:26) |
| [`dist/`](../dist/), [`release/`](../release/) | Generated build output / packaged binaries | — | Git-ignored; regenerate, never hand-edit |

**Ignore for now:** [`core/build_cv.py`](../core/build_cv.py) and [`core/edit_cv.py`](../core/edit_cv.py) are the legacy Python prototype (pre-JS-core); [`ui/app.bundle.js`](../ui/app.bundle.js) is a stale pre-Vite bundle. Neither is part of the running app (see [`docs/architecture.md`](./architecture.md) §9).

## 5. The three contracts you must master

You do **not** need to memorize every function. Master these three seams and you can reason about any feature:

1. **The data contract — [`core/cv_schema.js`](../core/cv_schema.js:1).** One profile JSON: `basics`, `experience`, `education`, `projects`, `skills`, `languages`, `achievements`, `presets`. Every item has a stable `id`, optional `tags`, and a `visible` flag. Skim [`docs/cv_example.json`](./cv_example.json) to see it concretely.
2. **The pipeline contract — [`core/`](../core/).** `profile + settings (locale, template, tags, include, exclude) → assembled CV → HTML string + quality warnings`. Entry points: [`generatePreview()`](../core/preview.js:27) for preview, [`exportCv()`](../core/export.js:27) for export. Selection precedence is specified in [`docs/architecture.md`](./architecture.md) §3.1.
3. **The shell contract — [`apps/electron/preload.js`](../apps/electron/preload.js:11).** The UI talks to the desktop through exactly six functions: `readProfile`, `writeProfile`, `openProfileDialog`, `saveProfileDialog`, `exportHtml`, `exportPdf`. In a plain browser these don't exist and the UI falls back to downloads/fetch. Handlers in [`apps/electron/main.js`](../apps/electron/main.js:233) validate everything and return `{ ok: true }` / `{ ok: true, cancelled: true }` / `{ ok: false, error }` — they never throw into the renderer.

### Trace: "I clicked Export PDF" (desktop)

```text
ui/app.js exportPdfBtn handler
  → exportCv()                      [core/export.js:27]  profile → HTML string
  → electronAPI.exportPdf(html)     [preload.js:11]      IPC invoke 'export:pdf'
  → main: resolveExportTarget()     [main.js:388]        native save dialog (cancel = silent no-op)
  → generatePdfViaPrintToPdf()      [main.js:412]        hidden window → printToPDF() [main.js:443]
  → fallback generatePdfViaWeasyPrint() [main.js:456]    only if printToPDF fails AND weasyprint on PATH
  → { ok, path } back to UI → success/failure alert; profile & preview untouched on failure
```

### Trace: "I typed in a form field" (any shell)

```text
ui/app.js bindInput handler
  → updateProfileField()            [core/editor.js:96]  immutable edit + validateCv()
  → appState.profile replaced
  → renderPreview()                 [ui/app.js:1003]
  → generatePreview()               [core/preview.js:27] select → assemble → quality → render
  → preview iframe srcdoc + quality banner updated
```

## 6. Setup: running in 10 minutes

Prerequisites: Node.js + npm, and (for the desktop window) a graphical session.

```bash
npm install                 # once: Vite, Electron, electron-builder, ajv

npm run dev                 # web editor at http://localhost:5173/ui/index.html
npm test                    # core unit tests (44 tests, colocated *.test.js in core/)

./scripts/init_user.sh      # if user/cv.json is missing: seed it from docs/cv_example.json
./scripts/build.sh --template swiss_grid_en --pdf   # CLI build (PDF needs weasyprint installed)
```

Desktop (two terminals — Vite first, then Electron):

```bash
npm run dev                 # terminal 1
npm run dev:electron        # terminal 2: Electron window on the Vite UI
npm run build:ui && npm run start:electron   # built UI via loopback server (no Vite)
npm run dist:linux          # packaged binaries → release/ (see docs/desktop.md)
```

First-run gotchas: Electron dev mode can serve a stale cached `app.js` after edits — reload the window before concluding your change broke. The npm scripts already handle `ELECTRON_RUN_AS_NODE` and `--no-sandbox`; don't remove them. Full details: [`docs/desktop.md`](./desktop.md).

## 7. Making your first safe change

1. **Pick your layer** from §4's table. UI behavior → [`ui/app.js`](../ui/app.js:1); data rules → `core/`; layout look → [`templates/`](../templates/); OS/file/PDF → [`apps/electron/main.js`](../apps/electron/main.js:163). If a change seems to need two layers, stop and re-read §3 — the seam is probably wrong.
2. **Read the rules** in [`docs/agents.md`](./agents.md) before editing: `core/` stays pure/immutable, `user/` stays isolated, changes stay scoped to one step.
3. **Work on `develop`**, not `main` (`main` = stable releases). See [`docs/plans/README.md`](./plans/README.md).
4. **Test with synthetic data only.** Never overwrite or commit a real [`user/cv.json`](../user/cv.json); copy it to a temp file or use fixtures like the existing `*.test.js` files do.
5. **Verify before finishing:** `npm test`, plus the manual workflow for the shell you touched (web: `npm run dev`; desktop: [`docs/desktop.md`](./desktop.md) workflow). Quote actual output when reporting.
6. **Docs in the same change:** if you alter a contract in §5, update the doc that specifies it (schema/selection/architecture) in the same commit.

## 8. Glossary (plain English)

| Term | Meaning |
|---|---|
| Profile | The user's whole career dataset as one JSON file |
| Preset | A named saved combination (locale + tags + include/exclude) inside the profile |
| Assembled CV | The profile after filtering for one specific build — what will actually be printed |
| Template | A layout file with `{{...}}` holes that the renderer fills with data |
| Locale | Language variant: `en` or `de` (template suffix + localized fields) |
| Shell | A host environment around the shared UI/core: browser, CLI, Electron (later: Android) |
| IPC | Communication between the Electron renderer (web page) and main process (OS access), via preload |
| `userData` | The per-user writable folder Electron gives packaged apps for their data |
| Loopback server | The `127.0.0.1`-only mini web server the desktop app uses to serve the built UI |
| Artifact | An export result descriptor from [`exportCv()`](../core/export.js:27): HTML content + suggested filename |

## 9. Self-check: you are integrated when you can answer

1. A user reports "my exported PDF is missing a job I can see in the editor." Which layer do you inspect first, and which contract (§5) decides whether that job *should* appear?
2. You need a new export format. Which files change, and which must *not* change (hint: §3, thin shells)?
3. Why does the built desktop app need a loopback server, but the Vite dev mode does not?
4. Where would a new Android shell reuse code, and where would it need its own adapter?
5. Trace "Save JSON" in desktop mode from click to disk. Where can it silently do nothing, by design?

If any answer is fuzzy, re-read the linked section — that is the intended loop, not a test to pass once.

## 10. Where to go next

- System picture: [`docs/architecture.md`](./architecture.md) → guided paths in [`docs/README.md`](./README.md).
- Editor UI work: [`docs/web_ui_architecture.md`](./web_ui_architecture.md) (shipped behavior, including action→core mapping §9 and error contract §10).
- Desktop/packaging work: [`docs/desktop.md`](./desktop.md), then future plans in [`docs/plans/`](./plans/README.md).
- CLI work: [`docs/cli_workflow.md`](./cli_workflow.md). Selection rules: [`docs/architecture.md`](./architecture.md) §3.1.
- Before any edit: [`docs/agents.md`](./agents.md).
