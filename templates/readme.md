# Templates Directory

This directory contains HTML/CSS templates for rendering assembled CV data from [`core/assembly.js`](../core/assembly.js) via [`core/render_html.js`](../core/render_html.js). Templates use mustache-style placeholders (for example `{{basics.fullName}}` and `{{#each experience}}` blocks) filled from the assembled profile; empty sections are omitted by the renderer.

## Active Templates (v1.0.0)

Every template layout is provided in paired German (`_de`) and English (`_en`) variants — seven layouts, 14 files total. All 14 are smoke-built by [`scripts/test.sh`](../scripts/test.sh) and are selectable in the Web UI and via the CLI (`./scripts/build.sh --template <name>`, see [`docs/cli_workflow.md`](../docs/cli_workflow.md)). The Web UI fetches them at runtime from `/templates/<name>.html`.

- [`swiss_grid_de.html`](./swiss_grid_de.html) / [`swiss_grid_en.html`](./swiss_grid_en.html): Clean Swiss grid layout.
- [`clean_editorial_de.html`](./clean_editorial_de.html) / [`clean_editorial_en.html`](./clean_editorial_en.html): Clean editorial layout.
- [`editorial_folio_de.html`](./editorial_folio_de.html) / [`editorial_folio_en.html`](./editorial_folio_en.html): Serif editorial folio layout with warm terracotta accent.
- [`mono_index_de.html`](./mono_index_de.html) / [`mono_index_en.html`](./mono_index_en.html): Monospace index layout with emerald accent.
- [`patch_board_de.html`](./patch_board_de.html) / [`patch_board_en.html`](./patch_board_en.html): Bordered banner layout with orange accent.
- [`studio_patch_de.html`](./studio_patch_de.html) / [`studio_patch_en.html`](./studio_patch_en.html): Dark hero block layout with amber accent.
- [`tty_term_de.html`](./tty_term_de.html) / [`tty_term_en.html`](./tty_term_en.html): Terminal shell prompt layout.
