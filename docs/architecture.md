# Architecture

> **Who this is for:** contributors/developers (this is the contributor tier — customers only need the root [`readme.md`](../readme.md); owner-only trajectory/monetization/popularization notes live in gitignored `private/`). A new developer (or the maintainer returning after a break) who needs the whole system in one sitting. Read this first, then follow the guided paths in [`docs/README.md`](./README.md). Status: v1.1.0 (Electron desktop shell + packaged binaries shipped).

## 1. The one-sentence mental model

typoCV stores **one JSON profile**, runs it through a **pure JavaScript core** that validates, filters, assembles, and renders it to HTML, and lets thin **shells** (browser UI, CLI, Electron desktop) handle only loading, saving, dialogs, and PDF conversion — never business logic.

If you remember nothing else, remember the arrow:

```text
profile JSON ──► validate ──► select/filter ──► assemble ──► quality-check ──► render HTML ──► preview / export
                     ▲                │
                     └── edit (immutable helpers, back to a new profile object)
```

Everything else in this document is detail behind that arrow.

## 2. Layers at a glance

```mermaid
flowchart TD
    Profile["Profile JSON<br/>user/cv.json (dev) or<br/><userData>/user/cv.json (packaged)"]
    subgraph Core["core/ — pure, platform-agnostic (no fs / process / DOM)"]
        Validate["validate_cv.js<br/>validateCv()"]
        Editor["editor.js<br/>createEmptyProfile(), update*(), add/remove/reorder"]
        Selection["selection.js<br/>selectVisible()"]
        Assembly["assembly.js<br/>assembleCv(), assembleWithPreset()"]
        Quality["quality_checks.js<br/>checkAssembledCv()"]
        Render["render_html.js<br/>renderTemplate(), renderCv()"]
        Preview["preview.js<br/>generatePreview()"]
        Export["export.js<br/>exportCv()"]
    end
    Templates["templates/*.html<br/>7 layouts × en/de = 14 files"]
    subgraph Shells["Shells — transport only, no rendering logic"]
        UI["ui/app.js + ui/index.html<br/>browser + Electron renderer"]
        CLI["scripts/render_bridge.js + build.sh<br/>CLI (weasyprint PDF)"]
        Main["apps/electron/main.js<br/>dialogs, fs, loopback server, printToPDF"]
        Preload["apps/electron/preload.js<br/>narrow electronAPI bridge"]
    end
    Profile --> Validate --> Assembly
    Editor --> Profile
    Assembly --> Selection --> Quality --> Render
    Templates --> Render
    Render --> Preview --> Export
    UI --> Editor
    UI --> Preview
    UI --> Export
    UI -->|"window.electronAPI (IPC)"| Preload --> Main
    CLI --> Export
    Export -->|"HTML string"| Main
    Main -->|"printToPDF / weasyprint fallback"| PDF["PDF file"]
    Export --> HTML["HTML file / download"]
```

| Layer | Lives in | Responsibility | Must never do |
|---|---|---|---|
| Data | [`user/`](../user/) (dev), Electron `userData` (packaged), [`docs/cv_example.json`](./cv_example.json) (example) | The single source of truth: one profile JSON with stable item IDs, tags, visibility flags, and named presets | Be committed to git; be bundled into release binaries |
| Core | [`core/`](../core/) | Schema validation, immutable editing, selection, assembly/localization, quality checks, HTML rendering, preview/export packaging | Use Node `fs`/`path`/`process`, DOM/`window`/`document`, or mutate its input (see [`docs/agents.md`](./agents.md)) |
| Templates | [`templates/`](../templates/) | Presentation only: HTML/CSS layouts with `{{...}}` placeholders filled from the assembled profile | Contain selection or business logic |
| Shared UI | [`ui/index.html`](../ui/index.html), [`ui/app.js`](../ui/app.js) | Editor forms, live preview iframe, quality banner; delegates every data operation to `core/` | Duplicate validation/selection/rendering logic; touch the filesystem directly in the browser |
| CLI shell | [`scripts/`](../scripts/) | Headless validate/edit/build; PDF via `weasyprint` | Be required by the UI or desktop app |
| Desktop shell | [`apps/electron/main.js`](../apps/electron/main.js), [`apps/electron/preload.js`](../apps/electron/preload.js) | Native dialogs, profile file I/O, loopback server for the built UI, PDF via `printToPDF()` | Re-implement assembly/rendering; leak raw `fs`/`ipcRenderer` to the renderer |
| Packaging | [`package.json`](../package.json) `build` field, [`build/`](../build/) | `electron-builder` config, icons, Linux AppImage / Windows targets | Ship `user/` or any personal profile data |

## 3. Data flow, step by step

1. **Load.** The UI starts from [`createEmptyProfile()`](../core/editor.js:11), then replaces it with the stored profile: via [`electronAPI.readProfile()`](../apps/electron/preload.js:11) in Electron, or by fetching [`user/cv.json`](../user/cv.json) in the browser. The CLI reads the `--input` path (default [`user/cv.json`](../user/cv.json)). See [`initApp()`](../ui/app.js:48).
2. **Edit.** Every keystroke calls an immutable helper from [`core/editor.js`](../core/editor.js) — [`updateBasics()`](../core/editor.js:56), [`updateProfileField()`](../core/editor.js:96), [`addItem()`](../core/editor.js:205), [`updateItem()`](../core/editor.js:288), [`reorderItem()`](../core/editor.js:342) — which validates with [`validateCv()`](../core/validate_cv.js:15) and returns a **new** profile object. The old object is never mutated, so a rejected edit leaves the last valid profile intact.
3. **Select.** [`selectVisible()`](../core/selection.js:18) decides which items appear, per item, in this precedence (full rules in §3.1 below): explicit `exclude` wins → explicit `include` → `visible: true` → OR-tag filter (inactive when no tags are selected).
4. **Assemble.** [`assembleCv()`](../core/assembly.js:136) applies selection plus locale and preset settings, producing the *assembled CV* — the profile reduced to exactly what this build will show. [`assembleWithPreset()`](../core/assembly.js:192) resolves a named preset from the profile's `presets` key first.
5. **Quality-check.** [`checkAssembledCv()`](../core/quality_checks.js:15) reports non-blocking warnings (missing basics, empty sections, oversized lists) shown in the UI banner; schema errors, by contrast, block edits/exports.
6. **Render.** [`renderTemplate()`](../core/render_html.js:473) fills a template from [`templates/`](../templates/) with the assembled data. A correct render contains no raw `{{...}}` placeholders. [`generatePreview()`](../core/preview.js:27) bundles steps 3–6 for the live preview iframe (`srcdoc`); [`listSupportedTemplates()`](../core/preview.js:71) lists the 7 layout names.
7. **Export.** [`exportCv()`](../core/export.js:27) re-runs the pipeline and returns an HTML string plus artifact descriptors. What happens next depends on the shell (Section 5): browser Blob download, Electron IPC write, or CLI file write. PDF is never produced by `core/` — the shell converts the HTML string (`printToPDF()` on desktop, `weasyprint` on CLI).

### 3.1 Selection rules (tags, visibility, overrides)

Selection is evaluated per item by [`selectVisible()`](../core/selection.js:18) in this order:

1. **Explicit `exclude` wins first.** If an item ID is in `exclude`, the item is dropped — even if it is also in `include`.
2. **Explicit `include` next.** If an item ID is in `include`, the item is kept regardless of `visible` or tags.
3. **Visibility.** Otherwise the item must have `visible: true`.
4. **OR-tag filter.** If any tags are active, a visible item is kept only if its `tags` contain at least one active tag; with no active tags, all visible items are kept.

Behavior details:

- **Default mode (no tag filter):** tag filtering is inactive; entries are taken by their `visible` flag, then manual include/exclude apply on top.
- **Tag selection (OR logic):** an entry matches if it contains **at least one** selected tag. With `tags: []` (or omitted), filtering falls back to default visibility. An item with no tags cannot match an active tag filter (unless explicitly included). When filtering is active, an item is kept only if `visible === true` **and** it matches a tag.
- **Manual overrides ignore `visible`:** an explicitly included item is kept even if `visible: false` or tag-mismatched; an explicitly excluded item is dropped even if `visible: true` or tag-matched.
- **Scope:** filtering applies to `experience`, `education`, `projects`, `skills`, `languages`, and `achievements`. Items without an `id` cannot be matched by include/exclude overrides.

## 4. Module map (`core/`)

Production modules only; each has a colocated `*.test.js` run by [`npm test`](../package.json:7).

| File | Key exports | Job in the pipeline |
|---|---|---|
| [`core/cv_schema.js`](../core/cv_schema.js:1) | [`cvSchema`](../core/cv_schema.js:1) | JSON Schema for a valid profile — the contract everything else trusts |
| [`core/validate_cv.js`](../core/validate_cv.js:15) | [`validateCv()`](../core/validate_cv.js:15) | Validate data against [`cvSchema`](../core/cv_schema.js:1) (via `ajv`); throws with a precise path on error |
| [`core/editor.js`](../core/editor.js:11) | [`createEmptyProfile()`](../core/editor.js:11), [`updateBasics()`](../core/editor.js:56), [`updateProfileField()`](../core/editor.js:96), [`addItem()`](../core/editor.js:205), [`removeItem()`](../core/editor.js:247), [`updateItem()`](../core/editor.js:288), [`reorderItem()`](../core/editor.js:342) | Immutable profile creation/editing; every mutation is validated before it returns |
| [`core/selection.js`](../core/selection.js:18) | [`selectVisible()`](../core/selection.js:18) | Per-item visibility: exclude → include → `visible` → OR-tags |
| [`core/assembly.js`](../core/assembly.js:136) | [`assembleCv()`](../core/assembly.js:136), [`assembleWithPreset()`](../core/assembly.js:192) | Selection + locale + preset → assembled CV |
| [`core/quality_checks.js`](../core/quality_checks.js:15) | [`checkAssembledCv()`](../core/quality_checks.js:15) | Warnings about the assembled CV (never blocks preview; blocks only strict export) |
| [`core/render_html.js`](../core/render_html.js:473) | [`buildTemplateContext()`](../core/render_html.js:276), [`renderTemplate()`](../core/render_html.js:473), [`renderCv()`](../core/render_html.js:504) | Fill `{{...}}` placeholders in a template from assembled data |
| [`core/preview.js`](../core/preview.js:27) | [`generatePreview()`](../core/preview.js:27), [`listSupportedTemplates()`](../core/preview.js:71) | Assemble + quality-check + render in one call, for the live preview |
| [`core/export.js`](../core/export.js:27) | [`exportCv()`](../core/export.js:27) | Assemble + render + package as export artifacts (`html` content, suggested filenames) |

Shell entry points: [`ui/app.js`](../ui/app.js:1) (shared UI, imports `core/` directly), [`scripts/render_bridge.js`](../scripts/render_bridge.js:63) `main()` (CLI), [`apps/electron/main.js`](../apps/electron/main.js:163) `createWindow()` (desktop), [`apps/electron/preload.js`](../apps/electron/preload.js:11) (the only bridge between renderer and main).

## 5. Runtime modes — same UI, different transport

The UI code is identical in every mode; only loading, saving, and PDF conversion change. Full desktop instructions: [`docs/desktop.md`](./desktop.md). Full CLI instructions: [`docs/cli_workflow.md`](./cli_workflow.md).

| Mode | How to run | UI + templates + profile served from | Save / import profile | HTML export | PDF export |
|---|---|---|---|---|---|
| Browser (dev) | [`npm run dev`](../package.json:8) (Vite on `:5173`) | Vite serves project root: [`ui/`](../ui/), [`templates/`](../templates/), [`user/`](../user/) | File System Access API / JSON download fallback | Blob download | Button shows CLI instructions only |
| Browser (built) | [`npm run build:ui`](../package.json:9) → serve [`dist/`](../dist/) **plus** [`templates/`](../templates/) and [`user/`](../user/) alongside | Static hosting of the build + runtime files (build does not copy them) | Same as browser dev | Blob download | Same CLI notice |
| CLI | [`scripts/build.sh`](../scripts/build.sh), [`scripts/edit_cv.js`](../scripts/edit_cv.js) | Reads [`user/cv.json`](../user/cv.json) from disk | `edit_cv.js` subcommands (validated, `--dry-run` supported) | File in [`user/out/`](../user/out/) | `weasyprint` via [`scripts/render_bridge.js`](../scripts/render_bridge.js:159) |
| Electron (dev) | [`npm run dev`](../package.json:8) + [`npm run dev:electron`](../package.json:10) | Vite URL (`ELECTRON_DEV_URL`); no loopback server | Native dialogs + `profile:*` IPC | Native save dialog via `export:html` IPC | [`printToPDF()`](../apps/electron/main.js:443) primary, `weasyprint` PATH fallback |
| Electron (built) | [`npm run build:ui`](../package.json:9) + [`npm run start:electron`](../package.json:11) | Loopback server [`startStaticServer()`](../apps/electron/main.js:115) on `127.0.0.1` serving [`dist/`](../dist/) + [`templates/`](../templates/) + [`user/`](../user/) | Same IPC as dev | Same IPC as dev | Same engines as dev |
| Electron (packaged) | [`npm run dist:linux`](../package.json:12) / [`npm run dist:win`](../package.json:13) → [`release/`](../release/) | Bundled inside the app archive (read-only); profile decoupled to `userData` via [`resolveUserRoot()`](../apps/electron/main.js:17) | Same IPC; default profile at `<userData>/user/cv.json`, seeded clean on first launch by [`seedDefaultProfileIfNeeded()`](../apps/electron/main.js:35) | Same IPC as dev | Same engines as dev |

Why the loopback server exists: the UI fetches absolute paths such as `/templates/*.html`, which do not work under `file://`. The server is `GET`/`HEAD`-only, bound to `127.0.0.1` on an ephemeral port, with path-traversal checks ([`resolveRequestPath()`](../apps/electron/main.js:82)).

## 6. Directory map

```text
typoCV/
├── core/            # Pure JS core (Section 4) + colocated *.test.js — start here
├── ui/              # Shared editor UI: index.html + app.js (Vite entry)
├── apps/electron/   # Desktop shell: main.js (main process), preload.js (bridge)
├── scripts/         # CLI: init_user.sh, build.sh, test.sh, edit_cv.js, render_bridge.js
├── templates/       # 7 layouts × _de/_en = 14 HTML templates (see templates/readme.md)
├── user/            # LOCAL DATA ONLY (git-ignored): cv.json, media/, out/ — never commit
├── docs/            # This file, guides, and future-work plans in docs/plans/
├── build/           # Packaging icons (icon.png, icon.ico)
├── dist/            # GENERATED by npm run build:ui (git-ignored)
└── release/         # GENERATED by dist:* scripts (git-ignored)
```

Named presets live **inside** the profile JSON (the `presets` key), not in a directory. There is no top-level `electron/`, `presets/`, or `plans/` directory anymore — desktop code is in [`apps/electron/`](../apps/electron/), future-work plans are in [`docs/plans/`](./plans/README.md).

## 7. Invariants — the rules that keep this design intact

These are enforced by convention and tests; breaking one is a design change, not a refactor. See [`docs/agents.md`](./agents.md) for the contributor version.

1. **`core/` stays platform-agnostic.** No Node filesystem/process APIs, no DOM/browser globals in production modules (tests may use them). This is what lets one core run in browser, CLI, and Electron unchanged.
2. **Core functions are pure and immutable.** Inputs are never mutated; edits return new objects. Invalid edits throw and the previous valid profile survives.
3. **`user/` is sovereign.** Personal data lives only there (or in packaged `userData`); it is git-ignored, never bundled, never overwritten automatically. Tests use synthetic fixtures, not real profiles.
4. **Shells transport, core decides.** The Electron main process writes files and converts PDFs; it never assembles or renders. The UI never re-implements selection/validation.
5. **The renderer gets a narrow bridge only.** [`apps/electron/preload.js`](../apps/electron/preload.js:11) exposes exactly six `electronAPI` methods (`readProfile`, `writeProfile`, `openProfileDialog`, `saveProfileDialog`, `exportHtml`, `exportPdf`) with `contextIsolation: true` and `nodeIntegration: false`. Raw `fs`/`ipcRenderer`/`child_process` never reach the renderer, and IPC handlers return `{ ok, ... }` results instead of throwing.
6. **Vanilla first.** Plain HTML/CSS/JS and ES modules; Vite only bundles/resolves modules (notably `ajv`). No frontend framework without explicit approval.
7. **Branches:** `main` is the stable release branch (tags cut from it); `develop` is the integration branch for unstable work. See [`docs/plans/README.md`](./plans/README.md).

## 8. Glossary

| Term | Meaning |
|---|---|
| Profile | The full CV dataset as JSON (schema: [`core/cv_schema.js`](../core/cv_schema.js:1)); one file, e.g. [`user/cv.json`](../user/cv.json) |
| Preset | A named bundle inside the profile (`presets` key) capturing locale + tags + include/exclude for a repeatable build |
| Assembled CV | A profile after selection/locale/preset filtering — exactly what one export will show ([`assembleCv()`](../core/assembly.js:136)) |
| Selection | Per-item keep/drop decision: `exclude` → `include` → `visible` → OR-tags (see §3.1) |
| Template | An HTML/CSS layout in [`templates/`](../templates/) with `{{...}}` placeholders; 7 layouts, each `_de`/`_en` |
| Locale | `en` or `de`; selects template suffix and localized fields |
| Artifact | An export output descriptor from [`exportCv()`](../core/export.js:27) (HTML content + suggested filename; PDF requested flag) |
| IPC | Electron inter-process channel between renderer and main, via the narrow preload bridge |
| `userData` | Electron's per-user writable app-data directory; packaged builds store the profile under `<userData>/user/cv.json` because the bundle itself is read-only |
| Loopback server | The `127.0.0.1` static server in [`startStaticServer()`](../apps/electron/main.js:115) that serves the built UI in Electron built/packaged modes |
| `asar` | Electron's app archive format; packaged binaries ship code+templates inside it, never `user/` data |

## 9. Proposed structure improvements (documented, not yet done)

Recorded here so the next refactor is a decision, not a discovery. None of these are required for v1.1.0; do them one at a time, on `develop`, with tests green.

| Proposal | Why | Risk / note |
|---|---|---|
| Move legacy Python prototype ([`core/build_cv.py`](../core/build_cv.py), [`core/edit_cv.py`](../core/edit_cv.py)) to an `archive/` folder or delete | They predate the JS core (v0.5.0-proto) and confuse newcomers about which engine is authoritative | Low risk if unreferenced — verify no script imports them first; keep history in git |
| Remove or regenerate [`ui/app.bundle.js`](../ui/app.bundle.js) | Appears to be a stale pre-Vite bundle; the live build is Vite from [`ui/app.js`](../ui/app.js) | Verify nothing references it before deleting |
| Include [`scripts/edit_cv.test.js`](../scripts/edit_cv.test.js) in [`npm test`](../package.json:7) | Currently [`npm test`](../package.json:7) runs only `core/*.test.js`, so CLI tests can silently rot | Low risk; one-line script change + run |
| Rename root `readme.md` → `README.md` | GitHub convention; improves discoverability on the repo home page | Touches every relative link to it — do with a link sweep |
| Split [`ui/app.js`](../ui/app.js) (1000+ lines) into small modules (state, bindings, lists, preview, export) | Largest single file; hardest for newcomers to navigate | Medium risk — behavior-preserving extraction only, harness-verified |

## 10. Where to go next

- **Just want to use it?** [`readme.md`](../readme.md) quickstarts (CLI / Web UI / Desktop).
- **New to the codebase (or to this stack)?** [`docs/developer_onboarding.md`](./developer_onboarding.md) first — it assumes no prior knowledge — then [`docs/README.md`](./README.md) guided reading paths.
- **Working on the editor UI?** [`docs/web_ui_architecture.md`](./web_ui_architecture.md) (shipped behavior, including the action→core mapping in §9 and error contract in §10; the former Phase 5 contract doc was merged there).
- **Working on desktop/packaging?** [`docs/desktop.md`](./desktop.md), then [`docs/plans/signing.md`](./plans/signing.md) / [`docs/plans/tauri_evaluation.md`](./plans/tauri_evaluation.md).
- **Working on CLI builds?** [`docs/cli_workflow.md`](./cli_workflow.md).
- **Contributing at all?** [`docs/agents.md`](./agents.md) — scope, verification, and git rules.
