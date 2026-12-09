# Local CLI Workflow & CV Generation

This document describes the local-first CLI workflow for initializing user datasets, compiling CVs across all localized templates, filtering tags/overrides, and generating PDFs using the `typoCV` toolchain.

## Overview of Scripts

All developer CLI scripts are located in [`scripts/`](../scripts/):
1. **`scripts/init_user.sh`**: Initializes [`user/cv.json`](../user/cv.json) and output directories from [`docs/cv_example.json`](./cv_example.json). Respects data sovereignty by never overwriting existing user files.
2. **`scripts/build.sh`**: The primary CLI compiler wrapper. Validates input JSON, assembles items based on locale, tags, and manual overrides, loads the specified HTML template, and writes output HTML (and optional PDF) to [`user/out/`](../user/out/).
3. **`scripts/render_bridge.js`**: Node.js ESM bridge script invoked by `build.sh` that ties together validation (`core/validate_cv.js`), assembly (`core/assembly.js`), and HTML rendering (`core/render_html.js`).
4. **`scripts/test.sh`**: Runs unit test suites (`npm test`) and executes an integration smoke build across all available templates with PDF export.

---

## Quickstart Commands

### 1. Initialize User Data
Before building a CV for the first time, initialize the local user directory:
```bash
./scripts/init_user.sh
```
This copies [`docs/cv_example.json`](./cv_example.json) to [`user/cv.json`](../user/cv.json) and creates `user/media/`, `user/output/`, and `user/out/`.

### 2. Run Tests & Smoke Builds
To execute the complete unit test suite and smoke-test building all templates with PDF export:
```bash
./scripts/test.sh
```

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
| `--template <name>` | Template identifier (`_de` or `_en`) | `swiss_grid_en` | `--template clean_editorial_de` |
| `--locale <code3>` | Optional 3-letter locale override (`deu`, `eng`) | Dataset default | `--locale deu` |
| `--tags <list>` | Comma-separated tag filter list (OR logic) | `[]` | `--tags backend,leadership` |
| `--include <ids>` | Comma-separated list of item IDs to explicitly include | `[]` | `--include exp-lead-1,edu-bsc` |
| `--exclude <ids>` | Comma-separated list of item IDs to explicitly exclude | `[]` | `--exclude proj-legacy` |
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
  - HTML Output: `user/out/cv_<template_name>.html` (e.g., `user/out/cv_swiss_grid_en.html`)
  - PDF Output (when `--pdf` is passed): `user/out/cv_<template_name>.pdf` (requires `weasyprint` installed in the environment).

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
