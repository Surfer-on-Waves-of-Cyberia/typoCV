# Architecture

## Core Principles

- **Platform-agnostic JS core:** Code in `core/` handles schema validation, tag and manual item selection, localization, and HTML/portfolio data preparation without depending on DOM, filesystem APIs, or heavy runtimes.

- **Data isolation:** Local user datasets and generated outputs live in `user/` (git-ignored), separate from reference schemas in `docs/`, starter/future presets in `presets/`, layouts in `templates/`, and UI/CLI shells in `apps/`.

## Subsystems & Directories

- `core/` — Pure JavaScript modules for selection logic, validation, and rendering payloads.
- `user/` — Local user JSON data and build artifacts, kept out of version control.
- `presets/` — Reserved for future reusable filter/role presets without mutating stored user data.
- `templates/` — HTML/CSS layouts designed for predictable print/PDF output and lightweight web/portfolio views.
- `apps/` — CLI, desktop, and mobile shells, including minimal interfaces for constrained or older devices.
- `docs/` — Schema reference, selection rules, architecture notes, and roadmap.

## Runtime & Export Boundaries

- **Desktop & mobile shells:** Wrappers in `apps/` load user JSON locally, invoke `core/`, and handle file access or native sharing/printing.

- **Older & constrained devices:** Mobile and low-spec targets avoid heavy embedded browser runtimes where possible, favoring lightweight UIs and local/system export paths.