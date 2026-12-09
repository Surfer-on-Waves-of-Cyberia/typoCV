# typoCV

A lightweight, data-sovereign resume and portfolio compiler that separates structured career data from layout and presentation. Built around a clean JavaScript core so the same data and selection engine can run locally on desktop and mobile devices without heavy runtimes or mandatory cloud dependencies.

## Overview

- **Single Source of Truth:** Store education, experience, projects, skills, and achievements once in a structured JSON dataset ([`docs/cv-schema.json`](./docs/cv-schema.json) as reference schema) with stable IDs, tags, and visibility flags.

- **Local-First & Isolated:** Keep personal data in `user/` offline on the user's device, cleanly separated from templates, presets, rendering logic, and platform shells. Detailed design and runtime boundaries live in [`docs/architecture.md`](./docs/architecture.md).

## Planned Tech Stack

- **Core Logic & Scripting:** Vanilla **JavaScript** (designed to stay lightweight and adaptable across environments, with optional future adoption of **TypeScript**).

- **Desktop & Mobile Shells:** Lightweight platform wrappers targeting desktop (Linux, macOS, Windows) and mobile (Android, iOS/iPadOS), with room for a minimal "lite" UI on constrained hardware.

- **Templates & Document Export:** HTML/CSS templates (starting with 1–2 reliable layouts) rendered locally to PDF via headless browser / print-to-PDF or local export tools, plus static web output for portfolios.

- **Storage:** Local JSON storage on disk or device storage by default; optional self-hosted server later for account sync and paid portfolio hosting.

- **Optional AI Layer (Later Stage):** Privacy-aware text refinement using open-source models (such as Mistral or Llama) only after client-side redaction of personal identifiers.

## Features

- **Structured Career Database:** Maintain a single JSON source of truth across career sections with tags (`#backend`, `#design`, `#management`, etc.) and visibility controls.

- **Fast Manual Assembly:** Filter and assemble tailored CVs from one dataset by selecting relevant tags, target roles, or specific items, including a fast workflow for urgent applications.

- **Portfolio & Multi-Format Output:** Generate clean PDFs locally without paywalls and derive minimal web/portfolio views from the same underlying data.

## Quick CLI Usage

Get started with local CV generation and PDF compilation:
```bash
# Initialize local user dataset
./scripts/init_user.sh

# Build a specific template with PDF export
./scripts/build.sh --template swiss_grid_en --pdf

# Run tests and smoke-build all 14 localized templates
./scripts/test.sh
```
For complete details on supported flags, tags, manual overrides, and output paths, see [`docs/cli_workflow.md`](./docs/cli_workflow.md).

## Project Structure

```text
typoCV/
├── core/            # Planned JS core: schema checks, tag/ID selection, localization, HTML/Portfolio builders
├── user/            # User CV data (local/git-ignored) & outputs
├── presets/         # Optional reusable tag filters or starter presets
├── templates/       # Focused HTML/CSS templates
├── apps/            # Platform wrappers (CLI / desktop / mobile interfaces)
└── docs/            # Architecture notes, roadmap, and design decisions
```

## Version History

- [x] `v0.5.0-proto` - Python Prototype with AI-generated Templates
- [ ] `v0.6.0-core` - 
