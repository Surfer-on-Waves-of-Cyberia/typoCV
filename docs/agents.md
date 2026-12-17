# agents.md — Contributor & Agent Rules

> Concise rules for humans and AI agents working on typoCV. New to the project? Read [`docs/developer_onboarding.md`](./developer_onboarding.md) first, then [`docs/architecture.md`](./architecture.md). This file is the enforceable subset — when in doubt, follow it.

## Documentation Tiers (where things belong)

| Tier | Location | Audience | Rule |
|---|---|---|---|
| Personal | `private/` (gitignored) | Project owner only | Trajectory, monetization, popularization. **Never commit, never reference from committed docs.** |
| Contributor | [`docs/`](./README.md) | Developers / team | Architecture, plans, guides, rules (this file). |
| Customer | Root [`readme.md`](../readme.md) + [`CHANGELOG.md`](../CHANGELOG.md) + [`assets/`](../assets/screenshots/) | End users | Brief idea, benefits, images, download/usage. No internals. |

- If a document would disadvantage the project if published → `private/`. If a contributor needs it to write code → `docs/`. If a customer needs it to decide/succeed → root readme, briefly.
- Update the doc that specifies a contract in the **same change** that alters the contract (schema, selection, IPC, CLI flags).

## Architecture & Data Sovereignty

- `core/` must stay platform-agnostic vanilla JavaScript (ES modules / clean functions): do NOT use `node:fs`, `node:path`, `process`, `window`, or `document` in `core/` production modules. (Test files `*.test.js` may use `node:fs` / `node:test` / `node:assert/strict`.)
- Keep `core/` functions pure and immutable: never mutate input profile objects; return new validated objects. Invalid edits throw and preserve the previous valid profile.
- Keep `user/` strictly isolated: never overwrite or commit personal files inside `user/` automatically; never commit secrets or generated personal artifacts unless explicitly requested. Test only with synthetic copies/fixtures; record md5 of `user/cv.json` before/after risky verification and confirm it is unchanged.
- Prefer vanilla HTML/CSS/JS for the shared UI and templates; do NOT introduce heavy frontend frameworks (such as React) or unnecessary npm dependencies without explicit approval. Vite is a bundler/dev server only.
- Shells transport, core decides: the Electron main process ([`apps/electron/main.js`](../apps/electron/main.js:163)) handles dialogs, file I/O, the loopback server, and PDF conversion — it must never re-implement assembly/rendering. The renderer gets only the narrow `electronAPI` bridge ([`apps/electron/preload.js`](../apps/electron/preload.js:11): `readProfile`, `writeProfile`, `openProfileDialog`, `saveProfileDialog`, `exportHtml`, `exportPdf`) with `contextIsolation: true`, `nodeIntegration: false`. Never leak raw `fs`/`ipcRenderer`/`child_process` to the renderer; IPC handlers return `{ ok, ... }` / `{ ok: true, cancelled: true }` / `{ ok: false, error }` and never throw to the renderer.
- Packaged storage: dev/source runs use `user/cv.json`; packaged runs use `<userData>/user/cv.json` via [`resolveUserRoot()`](../apps/electron/main.js:17) with first-run seeding ([`seedDefaultProfileIfNeeded()`](../apps/electron/main.js:35)). Never bundle `user/` into release binaries; verify `app.asar` contents when packaging changes.

## Workflow & Scope

- Inspect existing files in `core/`, `docs/`, `templates/`, `scripts/`, `ui/` and `apps/` before editing. Pick the correct layer first (see [`docs/developer_onboarding.md`](./developer_onboarding.md) §4 map); if a change seems to need two layers, stop and re-check the seam.
- Keep each change focused on the single plan step requested; do not refactor unrelated files or expand scope into future steps.
- If a change alters data contracts or schema behavior, present a brief plan and wait for confirmation before broad edits.
- Branches: `main` is the stable release branch (tags cut from it); `develop` is the integration branch for unstable/in-progress work. Land work on `develop` first; merge to `main` only when stable and verified. Future-work plans live one-topic-per-file in [`docs/plans/`](./plans/README.md).

## Verification

- Run existing tests and quote actual output before finishing a step: `npm test` (runs `core/*.test.js` only — note [`scripts/edit_cv.test.js`](../scripts/edit_cv.test.js) is not included), `./scripts/test.sh` for the full smoke build across main 14 templates where relevant.
- For Electron changes: `node --check apps/electron/main.js apps/electron/preload.js`, `npm run build:ui`, and exercise the real workflow (edit → save → preview → HTML/PDF export) in the affected mode(s) — dev (`npm run dev` + `npm run dev:electron`) and/or built (`npm run build:ui` + `npm run start:electron`). Watch for the stale-cache trap: Electron dev mode can serve a stale `app.js` module after `ui/app.js` changes — reload ignoring cache before concluding a defect. Dialog-cancel must be a silent no-op; PDF failure must surface `PDF export failed` with no file written and profile/preview untouched.
- Combine checks against [`docs/cv_example.json`](./cv_example.json) with small inline synthetic fixtures in `*.test.js` to cover edge cases without coupling tests purely to example data.
- Verify all relative Markdown links still resolve after doc moves/renames.

## Git Rules

- NEVER run `git commit`, `git push`, `git checkout`, `git reset`, `git merge`, `git rebase`, `git add`, `git stash`, or any state-changing `git` command. (Read-only `git status`/`git diff`/`git log` are fine.)
- At the end of each step, list all created/modified files and suggest a clear conventional commit message for manual review, e.g. `feat(desktop): ...`, `fix(ui): ...`, `docs: ...`.
