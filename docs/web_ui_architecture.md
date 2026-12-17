# typoCV Web UI & Browser Build Architecture Guide

This document provides comprehensive technical documentation for the **typoCV** shared web user interface (`ui/`), its integration with platform-agnostic core modules (`core/`), and its Vite bundling and build architecture.

> **Electron note (v1.1.0):** The same UI runs inside the Electron desktop shell ([`apps/electron/main.js`](../apps/electron/main.js)). In Electron, Save/Import/Export use native dialogs via the narrow preload IPC ([`apps/electron/preload.js`](../apps/electron/preload.js:11)) and PDF export uses Electron `printToPDF()` — see [`docs/desktop.md`](./desktop.md). Browser-only behaviors described below (Blob downloads, CLI PDF notice) apply only when `window.electronAPI` is absent. For the whole-system picture, start with [`docs/architecture.md`](./architecture.md).

---

## 1. Purpose and Scope

The typoCV Web UI (`ui/index.html` and [`ui/app.js`](../ui/app.js)) serves as a lightweight, responsive graphical interface for editing profiles, configuring build presets, filtering CV items via tags or manual overrides, and rendering live previews across all supported HTML templates and locales (`en` / `de`).

- **Target Environments**: Modern desktop browsers (Chrome, Firefox, Safari, Edge) and normal mobile browsers.
- **Core Separation**: The Web UI contains **zero business logic**. All data manipulation, schema validation, selection rules, quality checking, template rendering context building, and export packaging are delegated entirely to pure ES modules in [`core/`](../core/).

---

## 2. Architecture & Component Relationships

```mermaid
graph TD
    UIHtml[ui/index.html] --> Vite[Vite Build Engine]
    UIApp[ui/app.js] -->|Imports| CoreEditor[core/editor.js]
    UIApp -->|Imports| CoreAssembly[core/assembly.js]
    UIApp -->|Imports| CorePreview[core/preview.js]
    UIApp -->|Imports| CoreExport[core/export.js]
    CoreEditor --> CoreValidate[core/validate_cv.js]
    CoreValidate --> AJV[npm: ajv]
    CoreAssembly --> CoreSelection[core/selection.js]
    CorePreview --> CoreRender[core/render_html.js]
    CorePreview --> CoreQuality[core/quality_checks.js]
    UIApp -->|Fetches| Templates[templates/*.html]
    UIApp -->|Fetches| UserProfile[user/cv.json]
```

### Component Responsibilities
- [`ui/index.html`](../ui/index.html): Provides the structural HTML layout, editor tabs, sidebar form controls, preview iframe viewport, and quality status banner.
- [`ui/app.js`](../ui/app.js): Manages the reactive `appState` object, binds event listeners across form inputs, tabs, dropdowns, and export buttons, and orchestrates live preview re-renders.
- [`core/editor.js`](../core/editor.js): Pure immutable profile creation and editing helpers (`createEmptyProfile`, `updateBasics`, `updateProfileField`, `addItem`, `removeItem`, `updateItem`, `reorderItem`).
- [`core/assembly.js`](../core/assembly.js): Pipeline assembling and localizing CV datasets (`assembleCv`, `assembleWithPreset`).
- [`core/preview.js`](../core/preview.js): Combines assembly, quality checking, and template resolution (`generatePreview`, `listSupportedTemplates`).
- [`core/export.js`](../core/export.js): Wraps preview generation, enforces strict validation when requested, and formats export artifact descriptors (`exportCv`).
- [`core/validate_cv.js`](../core/validate_cv.js): JSON Schema validation wrapper using `ajv`.
- `templates/`: HTML templates (`swiss_grid_en.html`, `clean_editorial_de.html`, etc.) used for rendering.
- `user/`: Local user profile JSON dataset storage.

---

## 3. User Interface & Editor Tabs

The Web UI features a responsive split-view layout:
- **Left Panel (Editor & Controls)**:
  - **Basics Tab**: Edits `fullName`, `currentRole`, `email`, and `phone`, the optional `address` fields (`street`, `postalCode`, `city`, `region`, `country`), and the `links` list (label + URL pairs, e.g. GitHub/LinkedIn/Video).
  - **Experience Tab**: Adds, reorders (`↑`/`↓`), or deletes professional experience items.
  - **Education Tab**: Manages academic credentials and degrees.
  - **Projects Tab**: Manages technical projects and repository links.
  - **Skills Tab**: Manages skill categories and proficiencies.
  - **Filters & Tags Tab**: Configures active OR-tags and manual `include`/`exclude` override lists.
- **Top Toolbar**:
  - **Preset Selector**: Loads named build presets from the profile `presets` key and applies the preset locale/tags/include/exclude to the UI settings.
  - **Locale Selector**: Switches between English (`en`) and German (`de`).
  - **Import JSON / Save JSON**: Imports a validated profile JSON file, or saves it via the File System Access API (`showSaveFilePicker`) with a download fallback.
  - **Export HTML**: Downloads the rendered HTML file blob.
  - **Export PDF**: Displays instructions for CLI PDF generation (`node scripts/render_bridge.js --template <name> --locale <code> --pdf`, requires `weasyprint`); PDF rendering itself happens in the CLI layer, not in the browser UI.
- **Preview Toolbar** (above the preview):
  - **Template Selector**: Switches between supported templates (`swiss_grid`, `clean_editorial`, `editorial_folio`, `mono_index`, `patch_board`, `studio_patch`, `tty_term`).
- **Right Panel (Live Preview & Quality Banner)**:
  - Live interactive `iframe` preview (rendered via `srcdoc`) reflecting edits in real-time.
  - Color-coded quality badge and status banner displaying pre-export warnings (e.g. missing contact info, oversized sections) or schema validation errors.

---

## 4. Application State (`appState`)

The UI maintains a single in-memory state tree:
```javascript
let appState = {
  profile: createEmptyProfile({ locale: "en" }), // Replaced by the fetched user/cv.json profile on load, when available
  settings: {
    locale: "en",
    templateName: "swiss_grid",
    tags: [],
    include: [],
    exclude: [],
    preset: null
  }
};
```
When any input changes or an item is modified, immutability helpers in `core/editor.js` return a new profile object. `renderPreview()` is immediately invoked, passing the updated profile and settings to [`generatePreview()`](../core/preview.js) and updating the live `iframe` and quality indicators.

---

## 5. Template System & Assembly Pipeline

- **Template Resolution**: Templates are loaded dynamically from `/templates/{templateName}_{locale}.html` (served from the project root). If fetching fails, a minimal built-in fallback HTML template is used.
- **Assembly Pipeline**: `assembleCv` applies selection rules in strict precedence:
  1. Explicit `exclude` overrides (highest priority).
  2. Explicit `include` overrides.
  3. OR-tag filtering against item tags and default visibility (`visible: true`).
- **Quality Checks**: [`checkAssembledCv()`](../core/quality_checks.js) inspects the assembled dataset for missing basics (`fullName`), empty key sections post-filtering, missing localized fields, and oversized counts.

---

## 6. Build Architecture & Browser Resolution (`Vite`)

### 6.1 The Original Problem: Bare Specifier Resolution
In native browser ES modules, importing npm packages using bare specifiers (such as `import Ajv from "ajv/dist/2020.js"`) caused resolution failures and import map maintenance complexity in browsers.

### 6.2 The Implemented Solution (`Vite`)
To make the shared core (which relies on `ajv` 8.20.0) fully executable in browser environments without altering core code, the project uses **Vite** as the build and development tool, replacing `esbuild` and manually maintained import maps.

- **Development Server**:
  ```bash
  npm run dev
  ```
  Serves the Web UI via Vite's local development server with automatic module resolution and HMR.
- **Production Build**:
  ```bash
  npm run build:ui
  ```
  Outputs a browser-compatible build into `dist/` (`dist/ui/index.html` plus bundled assets under `dist/assets/`). Template files and `user/cv.json` are not copied into `dist/`; they are fetched at runtime, so the project root (or those files alongside the build) must be served.
- **Configurable Base Path**:
  The Vite base path is configurable via `VITE_BASE_PATH` (defaulting to `./`), so the production build can be served from a configurable base path in normal mobile/desktop browsers.

---

## 7. Development & Build Workflow

To run the Web UI locally:
1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Start Development Server**:
   ```bash
   npm run dev
   ```
3. **Build for Production**:
   ```bash
   npm run build:ui
   ```

---

## 8. Known Limitations
- **In-Memory State & Auto-Persistence**: Profile modifications made in the Web UI exist in memory until saved. In the Electron desktop shell, item additions, edits, and deletions automatically persist back to `user/cv.json` in the background via IPC (`profile:write`). In a plain browser, saving uses the File System Access API (`showSaveFilePicker`) where available, with a download fallback.
- **Runtime Fetch Dependency**: Template files (`templates/*.html`) and the profile (`user/cv.json`) are fetched via HTTP from the served project root during development/runtime. The Vite production build does not bundle them, so they must be served alongside `dist/`; if a template fetch fails, the UI falls back to a minimal built-in template.
- **PDF in Browser**: In a plain browser, the Export PDF button only shows CLI instructions (`weasyprint` via the CLI render bridge). In the Electron desktop shell, the same button exports a real PDF via `printToPDF()` (primary) with `weasyprint` as an optional PATH fallback — see [`docs/desktop.md`](./desktop.md).

---

## 9. User Actions Mapped to `core/` Calls

| UI Action | Trigger / Event | Underlying Core Function(s) | State Mutation / Handling |
| :--- | :--- | :--- | :--- |
| **Initialize Profile** | App load / New file | [`createEmptyProfile({ locale })`](../core/editor.js:11) | Sets `appState.profile`, triggers validation & preview. |
| **Update Basics** | Input change in Basics form | [`updateBasics(state.profile, updates)`](../core/editor.js:56) | Replaces `state.profile`, re-runs preview. |
| **Update Field** | Top-level field change | [`updateProfileField(state.profile, path, value)`](../core/editor.js:96) | Replaces `state.profile`, validates, re-renders. |
| **Add Collection Item** | Click "Add Item" in section | [`addItem(state.profile, section, newItem)`](../core/editor.js:205) | Appends item with unique ID, updates profile. |
| **Update Collection Item** | Edit item form / toggle include/exclude | [`updateItem(state.profile, section, id, updates)`](../core/editor.js:288) | Updates specific item immutably. |
| **Remove Item** | Click "Delete" on item | [`removeItem(state.profile, section, id)`](../core/editor.js:247) | Removes item by ID. |
| **Reorder Item** | Click "Move Up" / "Move Down" | [`reorderItem(state.profile, section, id, newIndex)`](../core/editor.js:342) | Reorders array elements. |
| **Select Preset** | Choose preset from dropdown | Preset fields copied into `appState.settings` in [`ui/app.js`](../ui/app.js); assembly then runs via [`generatePreview()`](../core/preview.js:27) (which calls [`assembleCv()`](../core/assembly.js:136)) | Applies preset locale, tags, includes, excludes to settings and re-renders. The UI does not call `assembleWithPreset` directly; that helper serves core/CLI consumers. |
| **Toggle Tag / Override** | Checkbox click in filters | [`assembleCv()`](../core/assembly.js:136) via preview | Re-runs assembly with updated `tags`, `include`, `exclude` (rules: [`docs/architecture.md`](./architecture.md) §3.1). |
| **Switch Locale / Template** | Select box change | [`generatePreview()`](../core/preview.js:27) | Updates `appState.settings`, regenerates HTML and quality checks. |
| **Save / Import JSON** | Toolbar buttons | Browser: File System Access API / download fallback. Electron: `electronAPI` profile IPC ([`apps/electron/preload.js`](../apps/electron/preload.js:11)) | Validated profile written/read; cancel is a silent no-op in Electron. |
| **Trigger Export HTML** | Click "Export HTML" | [`exportCv()`](../core/export.js:27) | Browser: downloads HTML blob. Electron: native save dialog via `export:html` IPC. |
| **Trigger Export PDF** | Click "Export PDF" | [`exportCv()`](../core/export.js:27) for the HTML string | Browser: shows CLI instructions (`node scripts/render_bridge.js --template <name> --locale <code> --pdf`). Electron: `export:pdf` IPC → `printToPDF()` primary, `weasyprint` fallback (see [`docs/desktop.md`](./desktop.md)). |

## 10. Error & Warning Handling Contract

1. **Schema validation errors** ([`core/editor.js`](../core/editor.js:11) & [`core/validate_cv.js`](../core/validate_cv.js:15)): thrown immediately on invalid edits/loads; surfaced via `alert()` (and `console.error`) with the exact path/message. Invalid edits are rejected by the core helpers, so the previous valid profile state is preserved. There are no sticky inline banners or toasts.
2. **Pre-export quality warnings** ([`core/quality_checks.js`](../core/quality_checks.js:15)): non-blocking notices (missing optional fields, empty filtered sections, oversized items) shown in the quality banner above the preview. In strict export mode (`options.strict = true` in [`core/export.js`](../core/export.js:27)), quality errors halt export by throwing; the Web UI export actions do not use strict mode.
3. **Runtime UI exceptions:** caught at the action boundary, logged to the console, and surfaced via `alert()` where the handler provides feedback, without crashing app state. Electron IPC failures follow the same pattern: the main process returns `{ ok: false, error }` and the UI alerts, leaving profile and preview untouched.
