# typoCV Web UI State/Action Contract & Layout Structure (Phase 5 / v1.0.0)

This document defines the architectural contract, application state shape, user action handlers mapped to [`core/`](../core/) functions, layout zones, and error/warning handling for the shared vanilla HTML/CSS/JS web UI in typoCV Phase 5.

---

## 1. Architectural Principles & Core Mapping

The shared web UI operates as a thin, platform-agnostic client layer over the pure ES modules in [`core/`](../core/):
1. **No Business Logic Duplication**: All editing, validation, assembly, preview rendering, quality checking, and export packaging are delegated directly to [`core/editor.js`](../core/editor.js), [`core/assembly.js`](../core/assembly.js), [`core/preview.js`](../core/preview.js), [`core/quality_checks.js`](../core/quality_checks.js), and [`core/export.js`](../core/export.js).
2. **Immutable State Management**: The UI maintains a single reactive application state tree in memory. Every user edit or action produces a new immutable state and triggers a debounced live preview re-render.
3. **Vanilla Stack**: Built with plain HTML5, CSS3 (CSS Grid / Flexbox), and vanilla ES6 modules without heavy frontend frameworks (no React/Vue/Angular) or external build steps.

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
| **Select Preset** | Choose preset from dropdown | [`assembleWithPreset(state.profile, presetName)`](../core/assembly.js) | Applies preset locale, tags, includes, excludes to `state.settings`. |
| **Toggle Tag / Override** | Checkbox click in filters | [`assembleCv(state.profile, options)`](../core/assembly.js) | Re-runs assembly with updated `tags`, `include`, `exclude`. |
| **Switch Locale / Template** | Select box change | [`generatePreview(state.profile, options)`](../core/preview.js) | Updates `state.settings`, regenerates HTML and quality checks. |
| **Trigger Export** | Click "Export HTML" / "Export PDF" | [`exportCv(state.profile, options)`](../core/export.js) | Generates export package (HTML file download blob / PDF shell bridge descriptor). |

---

## 4. Layout Structure & UI Panels

The web UI uses a responsive CSS Grid master-detail / split-view layout for desktop, adapting to a stacked tabbed layout on smaller screens.

```
+-----------------------------------------------------------------------------------+
| Top Navigation Bar: [typoCV v1.0.0] [Preset Selector ▼] [Locale (EN/DE)] [Export ▾]|
+-----------------------------------------------------------------------------------+
| Primary Layout Grid (Desktop Split View: 45% Controls / 55% Live Preview)         |
+-----------------------------------+-----------------------------------------------+
| LEFT PANEL: Controls & Editor     | RIGHT PANEL: Live Preview & Quality Warnings  |
|                                   |                                               |
| [Tabs: Editor | Filters | Presets]| [Toolbar: Template ▼ | Zoom | Refresh]        |
| +-------------------------------+ | +-------------------------------------------+ |
| | Section Selector:             | | |                                           | |
| | [Basics] [Exp] [Edu] [Skills] | | |               LIVE HTML PREVIEW           | |
| +-------------------------------+ | |              (iframe or shadowDOM)        | |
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
   - Displayed as sticky inline error banners above the form with exact path and error message.
   - Prevents export until fixed.
2. **Pre-Export Quality Warnings (`core/quality_checks.js`)**:
   - Non-blocking quality notices (e.g. missing optional fields, empty filtered sections, oversized items).
   - Displayed in a collapsible Quality Panel / Banner with color-coded badges (⚠️ Warning vs ❌ Error).
   - In strict export mode (`options.strict = true`), quality errors halt export; warnings allow export with user confirmation.
3. **Runtime UI Exceptions**:
   - Caught at the action boundary, logged to console, and surfaced via toast notifications without crashing the web app state.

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
    CoreExport --> ExportOutput[Download HTML Blob / PDF Descriptor]
```
