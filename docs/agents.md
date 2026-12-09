## Architecture & Data Sovereignty
- `core/` must stay platform-agnostic vanilla JavaScript (ES modules / clean functions): do NOT use `node:fs`, `node:path`, `process`, `window`, or `document` inside `core/`.
- Keep `user/` strictly isolated: never overwrite or commit personal files inside `user/` automatically, and never commit secrets or generated personal artifacts unless explicitly requested.
- Prefer vanilla HTML/CSS/JS for the shared UI and templates; do NOT introduce heavy frontend frameworks (such as React) or unnecessary npm dependencies without explicit approval.

## Workflow & Scope
- Inspect existing files in `core/`, `docs/`, `templates/`, and `apps/` before editing.
- Keep each change focused on the single roadmap step requested; do not refactor unrelated files or expand scope into future steps.
- If a change alters data contracts or schema behavior, present a brief plan and wait for confirmation before broad edits.

## Verification
- Run existing tests and validation scripts (`node --test` or `npm test` where configured) and quote the actual command output before finishing a step.

## Git Rules
- NEVER run `git commit`, `git push`, `git checkout`, `git reset`, `git merge`, `git rebase`, `git add`, `git stash`, or any state-changing `git` command.
- At the end of each step, list all created/modified files and suggest a clear conventional commit message for manual review.