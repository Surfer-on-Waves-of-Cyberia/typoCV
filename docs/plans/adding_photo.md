# Plan: Adding Photo to the CV

Status: Planned (big feature addition).

## 1. Overview & Context

Many professional CV layouts benefit from or require a candidate photo (headshot/portrait). Currently, typoCV profile data (`core/cv_schema.js`) and templates (`templates/`) do not support embedding a candidate photo.

This plan outlines the architecture, data schema updates, editor changes, storage handling across shells, and template rendering updates required to support adding a photo to the CV.

---

## 2. Requirements & Scope

- **Profile Schema (`core/cv_schema.js`):** Add an optional `photo` field under `basics` or root level containing the image reference (e.g., base64 data URI, relative path, or absolute file path handled by the storage layer/shell).
- **Core Pure Logic (`core/`):** Ensure `core/editor.js` helpers handle setting/removing the photo and `core/validate_cv.js` validates its format/presence when provided. `core/` remains pure and platform-agnostic (no direct `fs` calls).
- **Editor UI (`ui/`):** Add a photo upload / selection control in the Basics tab (supporting file picker, preview thumbnail, and remove button).
- **Shell Storage & Asset Handling (`apps/electron/` and other shells):** Handle local image storage in the user media directory (`user/media/` or platform equivalent) or standard data URIs so that HTML/PDF export and offline viewing work seamlessly.
- **Templates (`templates/`):** Update existing or new template slots to optionally render the candidate photo cleanly when present, maintaining strict print/PDF fidelity.

---

## 3. Detailed Technical Steps

- [ ] **Schema Update (`core/cv_schema.js`):**
      - Extend the `basics` schema to optionally accept a `photo` string property (URL, data URI, or relative path).
      - Update validation rules in `core/validate_cv.js`.
- [ ] **Editor Logic (`core/editor.js`):**
      - Add helper functions to update/remove the photo field within the profile basics object immutably.
- [ ] **UI Controls (`ui/`):**
      - Add a photo upload / preview section in the Basics form tab.
      - Support selecting an image file, resizing/compressing if necessary, and storing it in the profile or user media directory.
- [ ] **Shell Asset Integration (`apps/electron/main.js` & preload):**
      - Expose helper IPC methods if needed for selecting image files via native dialogs and storing them in the user media folder.
- [ ] **Template Rendering (`core/render_html.js` & `templates/`):**
      - Update HTML template slots across locales to display the candidate photo when present in the assembled profile data.
- [ ] **Testing & Verification:**
      - Add unit tests in `core/editor.test.js`, `core/validate_cv.test.js`, and `core/render_html.test.js`.
      - Verify the complete workflow (edit profile with photo -> preview -> HTML export -> PDF export) in Electron and web modes.

---

## 4. Non-Goals & Constraints

- No mandatory photo requirement (must remain completely optional; CVs without photos must render identically to current behavior).
- No mandatory cloud uploads; photos remain stored locally alongside `cv.json` or embedded as data URIs.
