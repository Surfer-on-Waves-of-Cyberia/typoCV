# Selection, Tags, and Manual Overrides

This document defines how **typoCV** selects entries from a user dataset when assembling a resume view based on manual selection.

## 1. Default Mode (No Tag Filter Selected)

When no tag buttons are selected:

- Tag filtering is inactive and nothing is auto-checked by tags.
- Entries are initially taken according to their `visible` flag.
- The user can then manually include specific items or exclude specific items on top of this base state.

## 2. Tag Selection (Optional "OR" Buttons)

When the user activates one or more tag buttons:

- Matching uses **OR** logic: an entry matches if it contains **at least one** selected tag.
- Tag selection acts as an optional helper on top of the dataset and prevents no manual adjustments.

## 3. Manual Overrides (Per-Item Control)

Manual per-item selection works on top of the default or tag-filtered state and **ignores `visible`**:

- **Explicit include:** A manually included item is added to the selection even if its `visible` flag is `false` or it did not match active tags.
- **Explicit exclude:** A manually excluded item is removed from the selection even if its `visible` flag is `true` or it matched active tags.