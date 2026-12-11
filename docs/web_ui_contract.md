# typoCV Web UI State/Action Contract & Layout Structure (Phase 5 / v1.0.0)

This document defines the architectural contract, application state shape, user action handlers mapped to [`core/`](../core/) functions, layout zones, and error/warning handling for the shared vanilla HTML/CSS/JS web UI in typoCV Phase 5.

> **Implementation status (v1.0.0):** This is the Phase 5 design contract. Where the shipped implementation in [`ui/app.js`](../ui/app.js) differs, the notes in Sections 1–5 below call it out explicitly (actual `appState` shape, immediate rather than debounced preview, Vite build step, preset handling, PDF button behaviour, and alert-based error surfacing). The contract tables remain useful as the action-to-core mapping reference.

---

## 1. Architectural Principles & Core Mapping

The shared web UI operates as a thin, platform-agnostic client layer over the pure ES modules in [`core/`](../core/):
1. **No Business Logic Duplication**: All editing, validation, assembly, preview rendering, quality checking, and export packaging are delegated directly to [`core/editor.js`](../core/editor.js), [`core/assembly.js`](../core/assembly.js), [`core/preview.js`](../core/preview.js), [`core/quality_checks.js`](../core/quality_checks.js), and [`core/export.js`](../core/export.js).
2. **Immutable State Management**: The UI maintains a single reactive application state tree in memory. Every user edit or action produces a new immutable state and triggers an immediate live preview re-render (the shipped implementation does not debounce).
3. **Vanilla Stack**: Built with plain HTML5, CSS3 (CSS Grid / Flexbox), and vanilla ES6 modules without heavy frontend frameworks (no React/Vue/Angular). Vite is used as the dev server and production bundler (`npm run dev` / `npm run build:ui`) so bare npm specifiers such as `ajv` resolve in the browser.

---

## 2. Application UI State Shape (`UIState`)

```javascript
const initialUIState = {
  // Raw profile dataset loaded in memory (matches core/cv_schema.js)
  profile: null,

  // Assembly, Filter, and Preview Control Settings
  settings: {
    locale: "en",          // "en" | "de"
    templateName: "swiss_grid", // e.g. "swiss_grid", "clean_editorial", etc.
    tags: [],              // Active OR-tags array (e.g. ["frontend", "lead"])
    include: [],           // Explicitly included item IDs array
    exclude: [],           // Explicitly excluded item IDs array
    activePreset: null     // Currently selected preset name (or null if custom)
  },

  // UI Navigation & View State
  view: {
    activeTab: "editor",   // "editor" | "preview" | "quality" | "presets"
    activeSection: "basics", // "basics" | "experience" | "education" | "projects" | "skills" | "languages" | "achievements"
    selectedItemId: null   // ID of item currently expanded/selected in editor
  },

  // Assembled / Preview / Quality Cache
  previewCache: {
    assembled: null,
    html: "",
    quality: {
      valid: true,
      errors: [],
      warnings: []
    },
    templateUsed: "swiss_grid_en",
    dirty: false
  },

  // System Notification / Status
  status: {
    loading: false,
    message: null,
    error: null
  }
};
```

**Implemented shape (v1.0.0):** The shipped [`ui/app.js`](../ui/app.js) keeps only `profile` and `settings` in `appState`. The profile starts as an empty profile for the default locale and is replaced by the fetched `user/cv.json` profile when available. The preset field is named `preset` (not `activePreset`). There are no `view`, `previewCache`, or `status` objects: tab switching is handled with DOM classes, preview/quality results are rendered directly into the preview iframe and quality banner, and notifications use `alert()`.

---

## 3. User Actions Mapped to `core/` Calls

| UI Action | Trigger / Event | Underlying Core Function(s) | State Mutation / Handling |
| :--- | :--- | :--- | :--- |
| **Initialize Profile** | App load / New file | [`createEmptyProfile({ locale })`](../core/editor.js) | Sets `state.profile`, triggers validation & preview. |
| **Update Basics** | Input change in Basics form | [`updateBasics(state.profile, updates)`](../core/editor.js) | Replaces `state.profile`, marks dirty, re-runs preview. |
| **Update Field** | Top-level field change | [`updateProfileField(state.profile, path, value)`](../core/editor.js) | Replaces `state.profile`, validates, updates cache. |
| **Add Collection Item** | Click "Add Item" in section | [`addItem(state.profile, section, newItem)`](../core/editor.js) | Appends item with unique ID, updates profile. |
| **Update Collection Item** | Edit item form / toggle include/exclude | [`updateItem(state.profile, section, id, updates)`](../core/editor.js) | Updates specific item immutably. |
| **Remove Item** | Click "Delete" on item | [`removeItem(state.profile, section, id)`](../core/editor.js) | Removes item by ID. |
| **Reorder Item** | Click "Move Up" / "Move Down" | [`reorderItem(state.profile, section, id, newIndex)`](../core/editor.js) | Reorders array elements. |
| **Select Preset** | Choose preset from dropdown | Preset fields copied into `state.settings` in [`ui/app.js`](../ui/app.js); assembly then runs via [`generatePreview(state.profile, options)`](../core/preview.js) (which calls [`assembleCv(state.profile, options)`](../core/assembly.js)) | Applies preset locale, tags, includes, excludes to `state.settings` and re-renders. The UI does not call `assembleWithPreset` directly; that helper is used by core/CLI consumers. |
| **Toggle Tag / Override** | Checkbox click in filters | [`assembleCv(state.profile, options)`](../core/assembly.js) | Re-runs assembly with updated `tags`, `include`, `exclude`. |
| **Switch Locale / Template** | Select box change | [`generatePreview(state.profile, options)`](../core/preview.js) | Updates `state.settings`, regenerates HTML and quality checks. |
| **Trigger Export HTML** | Click "Export HTML" | [`exportCv(state.profile, options)`](../core/export.js) | Generates the export package and downloads the HTML file blob. |
| **Trigger Export PDF** | Click "Export PDF" | None in the browser UI | Shows CLI instructions (`node scripts/render_bridge.js --template <name> --locale <code> --pdf`); PDF generation happens via `weasyprint` in the CLI layer. |

---

## 4. Layout Structure & UI Panels

The web UI uses a responsive split-view layout for desktop (editor panel 48% / preview panel 52% in [`ui/index.html`](../ui/index.html)). The diagram below is schematic; labels match the shipped v1.0.0 UI.

```
+-----------------------------------------------------------------------------------+
| Top Bar: [typoCV v1.0.0] [Preset ▼] [Locale (EN/DE)] [Import JSON] [Export JSON]  |
|          [Save JSON] [Export HTML] [Export PDF]                                   |
+-----------------------------------------------------------------------------------+
| Primary Layout (Desktop Split View: 48% Editor / 52% Live Preview)               |
+-----------------------------------+-----------------------------------------------+
| LEFT PANEL: Controls & Editor     | RIGHT PANEL: Live Preview & Quality Warnings  |
|                                   |                                               |
| [Tabs: Basics | Experience | ...] | [Toolbar: Template ▼ | Quality Badge]         |
| +-------------------------------+ | +-------------------------------------------+ |
| | Active tab form / item lists  | | |                                           | |
| | [Basics] [Exp] [Edu] [Skills] | | |               LIVE HTML PREVIEW           | |
| | [Projects] [Filters & Tags]   | | |              (iframe via srcdoc)          | |
| | Active Section Form / Editor  | | |                                           | |
| |                               | | |                                           | |
| | - Full Name: [__________]     | | |                                           | |
| | - Current Role: [_______]     | | |                                           | |
| | - Experience Items [ + Add ]  | | |                                           | |
| |   * Senior Engineer (ID: exp1)| | |                                           | |
| |     [Edit] [Delete] [↑] [↓]   | | +-------------------------------------------+ |
| |                               | | | Quality Banner: 2 Warnings ⚠️             | |
| |                               | | | - Missing phone number                    | |
| |                               | | | - Oversized skills count (32 > 30)        | |
| +-------------------------------+ | +-------------------------------------------+ |
+-----------------------------------+-----------------------------------------------+
```

---

## 5. Error & Warning Handling Contract

1. **Schema Validation Errors (`core/editor.js` & `core/validate_cv.js`)**:
   - Thrown immediately when an invalid edit or file load occurs.
   - Surfaced in the shipped UI via `alert()` dialogs (and `console.error`) with the exact path and error message; there are no sticky inline banners or toast notifications in v1.0.0.
   - Invalid edits are rejected by the core helpers, so the previous valid profile state is preserved.
2. **Pre-Export Quality Warnings (`core/quality_checks.js`)**:
   - Non-blocking quality notices (e.g. missing optional fields, empty filtered sections, oversized items).
   - Displayed in the Quality Banner with a color-coded badge (success / warning / error) above the preview.
   - In strict export mode (`options.strict = true` in [`core/export.js`](../core/export.js)), quality errors halt export by throwing. The Web UI Export HTML action does not use strict mode and has no confirmation flow for warnings.
3. **Runtime UI Exceptions**:
   - Caught at the action boundary, logged to the console, and surfaced via `alert()` where the handler provides user feedback, without crashing the web app state.

---

## 6. Mermaid Architecture Flow Diagram

```mermaid
graph TD
    User([User Action: Edit / Filter / Switch]) --> ActionHandler[UI Action Handler]
    ActionHandler --> CoreEditor[core/editor.js or assembly.js]
    CoreEditor --> StateUpdate[Update UIState & Profile]
    StateUpdate --> PreviewGen[core/preview.js: generatePreview]
    PreviewGen --> QualityCheck[core/quality_checks.js: checkAssembledCv]
    PreviewGen --> HTMLRender[core/render_html.js: renderTemplate]
    HTMLRender --> DOMUpdate[Update UI Preview Pane & Quality Badges]
    User --> ExportClick[Click Export]
    ExportClick --> CoreExport[core/export.js: exportCv]
    CoreExport --> ExportOutput[Download HTML Blob]
```
