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
- **Behavior when no tags are passed (`tags: []` or `tags` omitted / empty):** Tag filtering is inactive (falls back to default `visible` filtering behavior).
- **Behavior when an item has no tags (`tags` array is missing or empty):** An item with no tags cannot match any active tag filter and will therefore not be selected via tag filtering (unless explicitly included — see Section 3).
- **Interaction with `visible`:** When tag filtering is active (non-empty tag array provided), an item is included if `visible === true` **and** its `tags` array contains at least one of the active filter tags.
- Tag selection acts as an optional helper on top of the dataset and prevents no manual adjustments.

## 3. Manual Overrides (Per-Item Control)

Manual per-item selection works on top of the default or tag-filtered state and **ignores `visible`**:

- **Explicit include:** A manually included item is added to the selection even if its `visible` flag is `false` or it did not match active tags.
- **Explicit exclude:** A manually excluded item is removed from the selection even if its `visible` flag is `true` or it matched active tags.

## 4. Precedence Summary

Selection is evaluated per item in this order (implemented in [`core/selection.js`](../core/selection.js)):

1. **Explicit exclude wins first.** If an item ID is in `exclude`, the item is dropped — even if it is also in `include`.
2. **Explicit include next.** If an item ID is in `include`, the item is kept regardless of `visible` or tags.
3. **Visibility.** Otherwise the item must have `visible: true`.
4. **OR-tag filter.** If any tags are active, a visible item is kept only if its `tags` contain at least one active tag; with no active tags, all visible items are kept.

Filtering applies to the `experience`, `education`, `projects`, `skills`, `languages`, and `achievements` sections. Items without an `id` cannot be matched by include/exclude overrides.
