<p align="center">
  <img src="build/icon.png" alt="typoCV logo" width="96">
</p>

# typoCV

**Your career data, once — every CV you need, locally.**

typoCV is a local-first resume compiler. You enter your experience, education, projects, and skills **once**, then tailor a focused CV for each application in seconds — and export it as HTML or PDF. No account, no cloud, no paywall between you and your own data.

## The idea

Applying for jobs means the same story, retold for every role: highlight the backend years here, the teaching there, drop the old project, add the new certificate. Traditional CV builders lock that story inside their platform and charge you to take it back out.

typoCV flips it around:

- **Your data is a single file on your device** — structured, portable, and yours forever.
- **Tailoring is filtering, not re-typing** — tag your entries (`#backend`, `#leadership`, `#design`), save presets per target role, and generate exactly the CV that fits.
- **Presentation is separate from content** — switch between professionally designed layouts and English/German at any time, with a live preview as you type.

## How it works

1. **Enter once.** Fill in your basics, experience, education, projects, and skills in the visual editor — or edit the JSON file directly.
2. **Tailor in seconds.** Pick a preset or tags, include/exclude individual entries, and watch the preview update live. Quality hints warn you about missing details before you export.
3. **Export anywhere.** Download a clean HTML file or a print-ready PDF (A4) — generated entirely on your machine.

## Screenshots

*Screenshots coming with the public launch — captures will live in `assets/screenshots/` (`editor.png`: editor with live preview, 1440×900 recommended; `templates.png`: template gallery). Until then, the fastest way to see typoCV is to run it: `npm run dev` opens the editor in your browser.*

## Get started

### Desktop app (recommended)

Download the packaged app for your system — no Node.js needed:

- **Linux:** `typoCV-1.1.0.AppImage` — run `chmod +x` once, then launch.
- **Windows:** `typoCV-1.1.0-portable.exe` — run directly. The binary is currently unsigned, so SmartScreen may warn; choose *More info - Run anyway* only for downloads you trust.

Verify downloads with `SHA256SUMS.txt`. On first launch the app creates a clean profile for you; from then on it opens your saved CV automatically. Full desktop workflow and troubleshooting: [`docs/desktop.md`](./docs/desktop.md).

### From source (web & CLI)

```bash
npm install
npm run dev          # visual editor in your browser (http://localhost:5173)
```

```bash
./scripts/init_user.sh                                # create your local profile from the example
./scripts/build.sh --template swiss_grid_en --pdf     # build a CV (PDF needs weasyprint)
```

## Privacy promise

Your CV data lives in one local JSON file (`user/cv.json` when running from source; the app's user-data folder when installed). typoCV has no account system, no tracking, and no mandatory cloud — optional sync/hosting is a future, opt-in idea, never a requirement.

## Good to know

- Binaries are **unsigned** for now (Windows SmartScreen / Linux `chmod +x` notes above); signing is planned.
- **macOS** builds are deferred; the web and CLI versions run anywhere Node.js runs.
- PDF in the plain browser UI shows CLI instructions; the desktop app and CLI export real PDFs.

## What's new in v1.1.0

First packaged desktop release: Electron shell with native save/open dialogs, local JSON save/import, and HTML/PDF export — plus Linux AppImage and Windows portable binaries. Details: [`CHANGELOG.md`](./CHANGELOG.md).

## For developers & contributors

This readme is the customer-facing overview. Development documentation — architecture, contributor rules, CLI/desktop internals, and future-work plans — lives in [`docs/`](./docs/README.md), starting with [`docs/developer_onboarding.md`](./docs/developer_onboarding.md) (no prior knowledge assumed), [`docs/architecture.md`](./docs/architecture.md), and [`docs/agents.md`](./docs/agents.md). Branches: `main` is the stable release branch; `develop` is for unstable work in progress.
