# typoCV Web UI & Browser Build Architecture Guide

This document provides comprehensive technical documentation for the **typoCV** shared web user interface (`ui/`), its integration with platform-agnostic core modules (`core/`), and its Vite bundling and build architecture.

---

## 1. Purpose and Scope

The typoCV Web UI (`ui/index.html` and [`ui/app.js`](ui/app.js)) serves as a lightweight, responsive graphical interface for editing profiles, configuring build presets, filtering CV items via tags or manual overrides, and rendering live previews across all supported HTML templates and locales (`en` / `de`).

- **Target Environments**: Modern desktop browsers (Chrome, Firefox, Safari, Edge), normal mobile browsers, and lightweight local shells (such as the Electron PC shell under `electron/`).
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
    UIApp -->|Fetches| UserProfile[user/master_cv_en.json]
```

### Component Responsibilities
- [`ui/index.html`](ui/index.html): Provides the structural HTML layout, editor tabs, sidebar form controls, preview iframe viewport, and quality status banner.
- [`ui/app.js`](ui/app.js): Manages the reactive `appState` object, binds event listeners across form inputs, tabs, dropdowns, and export buttons, and orchestrates live preview re-renders.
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
  - **Basics Tab**: Edits `fullName`, `currentRole`, `email`, and `phone`.
  - **Experience Tab**: Adds, reorders (`↑`/`↓`), or deletes professional experience items.
  - **Education Tab**: Manages academic credentials and degrees.
  - **Projects Tab**: Manages technical projects and repository links.
  - **Skills Tab**: Manages skill categories and proficiencies.
  - **Filters & Tags Tab**: Configures active OR-tags and manual `include`/`exclude` override lists.
- **Top Toolbar**:
  - **Preset Selector**: Loads named build presets from `cvData.presets`.
  - **Locale Selector**: Switches between English (`en`) and German (`de`).
  - **Template Selector**: Switches between supported templates (`swiss_grid`, `clean_editorial`, `editorial_folio`, `mono_index`, `patch_board`, `studio_patch`, `tty_term`).
  - **Export HTML**: Downloads the rendered HTML file blob.
  - **Export PDF**: Displays instructions for CLI PDF generation (`node scripts/render_bridge.js --pdf`).
- **Right Panel (Live Preview & Quality Banner)**:
  - Live interactive `iframe` preview reflecting edits in real-time.
  - Color-coded quality badge and status banner displaying pre-export warnings (e.g. missing contact info, oversized sections) or schema validation errors.

---

## 4. Application State (`appState`)

The UI maintains a single in-memory state tree:
```javascript
let appState = {
  profile: null, // Parsed CV data object matching cv_schema.js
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

- **Template Resolution**: Templates are loaded dynamically from `../templates/{templateName}_{locale}.html`. If network fetching fails, a robust fallback HTML template is used.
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
  Outputs a self-contained browser-compatible build into `dist/`.
- **Configurable Base Path**:
  The Vite base path is configurable via `VITE_BASE_PATH` (defaulting to `./`), ensuring the production build runs smoothly from Electron's packaged resources as well as normal mobile/desktop browsers without introducing Electron-specific dependencies into the browser application.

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

### Electron Integration Considerations
- Electron's main process loads the production build locally (or points to `dist/index.html`).
- Because Vite supports configurable base paths (`VITE_BASE_PATH`), assets resolve correctly whether loaded via `file://` protocols inside Electron packages or via standard HTTP servers in browsers.
- No direct dependencies exist between the UI and Electron.

---

## 8. Known Limitations
- **In-Memory State**: Profile modifications made in the Web UI exist in memory. Direct file saving to `user/` from the browser is restricted by security sandboxes (local file saving is handled via HTML blob downloads or delegated to the Electron desktop shell).
- **Network Dependency**: Template files (`templates/*.html`) and sample profiles (`user/master_cv_en.json`) are fetched via HTTP during development/runtime.
