# Plan: Unique ID Generation Techniques & UX Improvements

## 1. Overview & Context
Stable item IDs in `app_typoCV` uniquely identify items across profile sections (e.g., `experience`, `education`, `projects`, `skills`) so presets can reliably include or exclude specific entries. 

Currently, IDs are generated using epoch timestamps (`${section.slice(0, 3)}_${Date.now()}`), which ensures uniqueness and chronological order but exposes raw numbers like `exp_1739542800000` in the UI selection sidebar, causing a suboptimal UX ("contra-UX").

This plan outlines the investigation into alternative unique ID techniques and documents the chosen path (Option A: Clean UI Display + Timestamp Stability).

---

## 2. ID Generation Techniques Investigated

| Technique | Format Example | Uniqueness Guarantee | Collision Risk | Readability / UX |
|---|---|---|---|---|
| **Epoch Milliseconds (Current)** | `exp_1739542800000` | Chronological & Monotonic | Negligible | Poor in UI (raw numbers) |
| **Short Alphanumeric Hash** | `exp_a8f3b2` | Pseudo-random (`16^6` space) | Very low for profile scale | Compact, clean |
| **Slugified Title + Counter** | `exp_senior_engineer_1` | Human-readable | Medium (depends on title) | High readability, brittle if titles change |
