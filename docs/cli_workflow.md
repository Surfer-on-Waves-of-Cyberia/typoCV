# Local CLI Workflow & CV Generation

This document describes the local-first CLI workflow for initializing user datasets, compiling CVs across all localized templates, filtering tags/overrides, and generating PDFs using the `typoCV` toolchain.

## Overview of Scripts

All developer CLI scripts are located in [`scripts/`](../scripts/):
1. **`scripts/init_user.sh`**: Initializes [`user/cv.json`](../user/cv.json) and output directories from [`docs/cv_example.json`](./cv_example.json). Respects data sovereignty by never overwriting existing user files.
2. **`scripts/edit_cv.js`**: CLI helper script for validating, initializing, and editing CV profiles (`user/cv.json`) using pure data engines (`core/editor.js` and `core/validate_cv.js`).
3. **`scripts/build.sh`**: The primary CLI compiler wrapper. Validates input JSON, assembles items based on locale, tags, and manual overrides, loads the specified HTML template, and writes output HTML (and optional PDF) to [`user/out/`](../user/out/).
4. **`scripts/render_bridge.js`**: Node.js ESM bridge script invoked by `build.sh` that ties together validation (`core/validate_cv.js`), assembly (`core/assembly.js`), and HTML rendering (`core/render_html.js`).
5. **`scripts/test.sh`**: Runs unit test suites (`npm test`) and executes an integration smoke build across all available templates (HTML output; the PDF variants in the script are currently commented out).

---

## Quickstart Commands

### 1. Initialize User Data
Before building a CV for the first time, initialize the local user directory:
```bash
./scripts/init_user.sh
```
This copies [`docs/cv_example.json`](./cv_example.json) to [`user/cv.json`](../user/cv.json) and creates `user/media/`, `user/output/`, and `user/out/`.

### 2. Edit Profile via CLI Helper
You can validate or modify `user/cv.json` using [`scripts/edit_cv.js`](../scripts/edit_cv.js):
```bash
node scripts/edit_cv.js validate
node scripts/edit_cv.js set-basics --updates '{"fullName": "New Name"}'
```

### 3. Run Tests & Smoke Builds
To execute the complete unit test suite and smoke-test building all templates (HTML output; PDF generation is exercised only when `--pdf` is passed explicitly to `build.sh`, not by `test.sh`):
```bash
./scripts/test.sh
```

---

## Using `scripts/edit_cv.js` (CLI Profile Editor)

The CLI profile editor (`scripts/edit_cv.js`) provides terminal subcommands to validate, initialize, and modify your CV dataset (`user/cv.json`) using pure core data engines (`core/editor.js` and `core/validate_cv.js`) while maintaining strict data sovereignty and file safety.

### Syntax
```bash
node scripts/edit_cv.js <subcommand> [options]
```

### Subcommands & Flags

| Subcommand | Description | Key Flags | Example |
| :--- | :--- | :--- | :--- |
| `validate` | Validates CV JSON against schema | `--input <path>` | [`node scripts/edit_cv.js validate`](../scripts/edit_cv.js:161) |
| `init` | Initializes new schema-aligned empty CV | `--input <path>`, `--locale <code>`, `--force`, `--dry-run` | [`node scripts/edit_cv.js init --locale en`](../scripts/edit_cv.js:180) |
| `set-basics` | Updates basics object fields | `--input <path>`, `--updates <json>`, `--field <path>`, `--value <val>`, `--dry-run` | [`node scripts/edit_cv.js set-basics --updates '{"fullName":"Jane Doe"}'`](../scripts/edit_cv.js:197) |
| `set-field` | Updates any profile field by dot-path | `--input <path>`, `--field <path>`, `--value <val>`, `--dry-run` | [`node scripts/edit_cv.js set-field --field locale --value de`](../scripts/edit_cv.js:225) |
| `add-item` | Adds item to a collection section | `--input <path>`, `--section <name>`, `--data <json>`, `--dry-run` | [`node scripts/edit_cv.js add-item --section experience --data '{"id":"exp-1", "visible":true, "role":"Dev", "organization":"Acme", "date":"2023"}'`](../scripts/edit_cv.js:243) |
| `update-item` | Updates item in a section by ID | `--input <path>`, `--section <name>`, `--id <id>`, `--data <json>`, `--dry-run` | [`node scripts/edit_cv.js update-item --section experience --id exp-1 --data '{"role":"Senior Dev"}'`](../scripts/edit_cv.js:268) |
| `remove-item` | Removes item by ID from section | `--input <path>`, `--section <name>`, `--id <id>`, `--dry-run` | [`node scripts/edit_cv.js remove-item --section experience --id exp-1`](../scripts/edit_cv.js:293) |
| `reorder-item` | Reorders item in section to index | `--input <path>`, `--section <name>`, `--id <id>`, `--index <num>`, `--dry-run` | [`node scripts/edit_cv.js reorder-item --section experience --id exp-2 --index 0`](../scripts/edit_cv.js:310) |

### File Safety & Error Behavior
- **Strict Input Checks**: Edit and validation subcommands fail immediately with a non-zero exit code if the input file does not exist (no silent auto-initialization on edits).
- **Explicit Initialization**: `init` guards against overwriting existing files unless `--force` is passed.
- **Pre-Write Schema Validation**: All mutations are validated against `core/cv_schema.js` via `core/validate_cv.js` before writing to disk.
- **Dry Run Support**: Pass `--dry-run` to preview validation or output changes without touching files.

---

## Using `scripts/build.sh`

The build script compiles your dataset using exact template names and supported flags.

### Syntax
```bash
./scripts/build.sh [options]
```

### Supported Flags

| Flag | Description | Default | Example |
| :--- | :--- | :--- | :--- |
| `--input <path>` | Path to input JSON dataset | `user/cv.json` | `--input user/my_custom_cv.json` |
| `--template <name>` | Template identifier including locale suffix (`_de` or `_en`) | `swiss_grid_en` | `--template clean_editorial_de` |
| `--preset <name>` | Named build preset from the profile `presets` key (locale, tags, include/exclude) | None | `--preset backend-lead` |
| `--locale <code>` | Optional locale override (`en`, `de`) | Dataset/preset default | `--locale de` |
| `--tags <list>` | Comma-separated tag filter list (OR logic) | `[]` (or preset tags) | `--tags backend,leadership` |
| `--include <ids>` | Comma-separated list of item IDs to explicitly include | `[]` (or preset includes) | `--include exp-lead-1,edu-bsc` |
| `--exclude <ids>` | Comma-separated list of item IDs to explicitly exclude | `[]` (or preset excludes) | `--exclude proj-legacy` |
| `--out-dir <dir>` | Output directory for generated HTML/PDF | `user/out` | `--out-dir user/output` |
| `--pdf` | Generate PDF output using `weasyprint` | `false` | `--pdf` |

---

## Supported Templates

Every template is provided in German (`_de`) and English (`_en`) variants:

- `swiss_grid_de` / `swiss_grid_en` — Clean Swiss grid layout.
- `clean_editorial_de` / `clean_editorial_en` — Clean editorial layout.
- `editorial_folio_de` / `editorial_folio_en` — Serif editorial folio layout with warm terracotta accent.
- `mono_index_de` / `mono_index_en` — Monospace index layout with emerald accent.
- `patch_board_de` / `patch_board_en` — Bordered banner layout with orange accent.
- `studio_patch_de` / `studio_patch_en` — Dark hero block layout with amber accent.
- `tty_term_de` / `tty_term_en` — Terminal shell prompt layout.

---

## Input / Output Paths

- **Input Dataset**: [`user/cv.json`](../user/cv.json) (git-ignored, user-owned).
- **Output Artifacts**: [`user/out/`](../user/out/) (or custom directory specified via `--out-dir`).
  - HTML Output: `user/out/cv_<template_name>_<locale>.html` — the template name already carries its locale suffix and the resolved locale is appended again, e.g. template `swiss_grid_en` with locale `en` produces `user/out/cv_swiss_grid_en_en.html`.
  - PDF Output (when `--pdf` is passed): `user/out/cv_<template_name>_<locale>.pdf` (requires `weasyprint` installed in the environment).

---

## Examples

1. **Build English Swiss Grid CV with PDF export:**
   ```bash
   ./scripts/build.sh --template swiss_grid_en --pdf
   ```

2. **Build German Clean Editorial CV filtered by `#backend` and `#cloud` tags:**
   ```bash
   ./scripts/build.sh --template clean_editorial_de --tags backend,cloud --pdf
   ```

3. **Build custom input with explicit include/exclude overrides:**
   ```bash
   ./scripts/build.sh --input user/cv.json --template mono_index_en --include exp-key-1 --exclude proj-old-2 --out-dir user/output --pdf
   ```
