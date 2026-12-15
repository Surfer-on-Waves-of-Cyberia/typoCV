# Plan: Mascot Guide — Gamified Q&A That Builds the CV

Status: Idea / planned (added 2026-12-13). **No AI in v1** — deterministic,
data-driven question flows only.

## Idea

A mascot character guides the user through a friendly, gamified question-and-answer
flow ("What is your name?", "Where did you work most recently?", "Want to add
another project?"). Each answer is mapped directly onto profile fields, so by the
end of the conversation the user has a complete, valid CV JSON — without ever
seeing a form or a JSON file. The mascot is an *alternative entry path* into the
same editor, not a replacement: every answer lands in the normal profile and can
be reviewed, edited, or exported with the existing tools.

## Principles

- **No AI in v1.** Questions, prompts, branching, and reactions are predefined
  data (a question-flow definition), not generated text. Optional AI help is a
  later layer — see [`ai_refinement.md`](./ai_refinement.md) (its client-side
  redaction prerequisite still applies before any model sees profile text).
- **Reuse the core, never bypass it.** Answers are applied through the existing
  immutable helpers — [`createEmptyProfile()`](../../core/editor.js:11),
  [`updateBasics()`](../../core/editor.js:56), [`updateProfileField()`](../../core/editor.js:96),
  [`addItem()`](../../core/editor.js:205), [`updateItem()`](../../core/editor.js:288) —
  so every intermediate profile is schema-validated by [`validateCv()`](../../core/validate_cv.js:15)
  exactly like manual editing. The mascot layer lives in the UI shell
  ([`ui/`](../../ui/)); `core/` should need no changes.
- **The user stays in control.** Skip any question, go back, edit answers in the
  normal editor at any time, and finish early with whatever exists so far.
- **Local-first, as always.** Answers never leave the device; progress persists
  only through the existing Save JSON flow.

## Experience sketch

1. **Welcome.** The mascot introduces itself, explains the journey ("Let's build
   your CV together — about 5 minutes"), and offers *Start* or *Browse the
   editor instead*.
2. **Basics.** Name, role, email, phone, links — one friendly question at a time,
   with the live preview updating alongside.
3. **Journey sections.** Experience, education, projects, skills, languages —
   each as a short loop: ask about one entry, then "Add another?" (yes → repeat,
   no → next section). Optional questions are explicitly skippable.
4. **Review.** The mascot summarizes what was collected, flags gaps (the same
   warnings as [`checkAssembledCv()`](../../core/quality_checks.js:15)), and offers
   *Fix in editor*, *Save*, or *Export HTML/PDF* via the existing flows.
5. **Gamification (light).** A journey/progress indicator per section, mascot
   reactions and encouragement, small milestone moments (first section done,
   profile complete). No points economy, streaks, or accounts in v1.

## Technical approach (v1)

- [ ] Define the question flow as data (JS/JSON in `ui/`): each step has an id,
      prompt text (`en`/`de`, matching template locales), input type (text,
      yes/no, choice, repeat-loop), the `core/` call it maps to, and the next
      step / branch condition. No prompt logic hardcoded in event handlers.
- [ ] Implement the mascot UI shell in [`ui/`](../../ui/): mascot avatar + speech
      bubble, one question at a time, progress indicator, skip/back controls,
      live preview pane reused from the editor. Mascot artwork is a small asset
      set (idle/happy/thinking poses) — style and licensing TBD (see Open
      questions); keep it lightweight (SVG/CSS preferred over raster sprites).
- [ ] Wire answers through `core/` editor helpers into `appState.profile` and
      re-render the preview after every answer, exactly like manual input
      (see the action→core mapping in [`docs/web_ui_architecture.md`](../web_ui_architecture.md) §9).
- [ ] Cover basics + at least one collection section (experience) end-to-end,
      then extend section by section (education, projects, skills, languages).
- [ ] Add flow tests with synthetic answers: a scripted Q&A run must end in a
      schema-valid profile whose preview/export matches manual entry of the
      same data. Test in browser and Electron modes; dialog-cancel and
      invalid-input behavior must match the editor's.
- [ ] Document the finished flow in `docs/` (user-facing summary may be added
      to the root `readme.md` only once shipped).

## Later phases (not v1)

- Richer branching (e.g. "Are you a student?" skips work history), per-profession
  question sets (see [`generic_templates.md`](./generic_templates.md)), and
  mascot personality/voice variants.
- Optional AI assistance on top of the deterministic flow (suggested phrasing,
  gap hints) — only under the redaction/local-first rules in
  [`ai_refinement.md`](./ai_refinement.md).
- Mobile: the flow is naturally phone-friendly; coordinate with
  [`android_capacitor.md`](./android_capacitor.md) so the mascot shell reuses
  the same UI/core.

## Open questions

- Mascot identity: one mascot or a cast? Name, species/style, tone of voice
  (playful vs. professional), and who creates the artwork?
- Target moment: first-run onboarding for new users only, or also a
  "fill the gaps" assistant for existing profiles?
- How much gamification is welcome vs. annoying for job-seekers under time
  pressure? (Default: skippable, quiet progress — never blocking.)

## Non-goals (v1)

- No AI/LLM generation, no free-form chat, no voice input.
- No accounts, cloud sync, or sharing of answers (see
  [`self_hosted_sync.md`](./self_hosted_sync.md) for that separate idea).
- No replacement of the manual editor — the mascot is an on-ramp, and the
  editor remains the power tool.

Notes: this plan deliberately reuses the proven seams — schema
([`core/cv_schema.js`](../../core/cv_schema.js:1)), pipeline
([`core/`](../../core/)), and shell bridge
([`apps/electron/preload.js`](../../apps/electron/preload.js:11)) — so the
mascot can ship without touching `core/` or the desktop shell.
