# Desktop Packaging Architecture (Phase 6, Step 5)

## Overview & Objectives

In Steps 1–4 of Phase 6, the Electron desktop application was implemented as a development and local-source shell driven via [`apps/electron/main.js`](../apps/electron/main.js).
Step 5 formalizes packaging the application into standalone, installable, and portable desktop executables for **Linux** and **Windows** without requiring users to install Node.js, clone the repository, or build the UI locally.

## Core Architectural Challenge: Decoupling Packaged Assets from User Data

### 1. Read-Only Application Resources vs. Writable User Storage
Currently, [`apps/electron/main.js`](../apps/electron/main.js:10) resolves paths relative to the project root:
```javascript
const projectRoot = path.join(__dirname, '../..');
const distRoot = path.join(projectRoot, 'dist');
const templatesRoot = path.join(projectRoot, 'templates');
const userRoot = path.join(projectRoot, 'user');
```
In a packaged application (e.g. inside an asar archive or an AppImage mount like `/tmp/.mount_typoCVxxxx` or `C:\Program Files\typoCV\resources`):
- `dist/` and `templates/` are **read-only application bundles**.
- `user/` **cannot** be written to because installation directories and asar archives are immutable at runtime.
- Furthermore, shipping a binary containing the developer's personal [`user/cv.json`](../user/cv.json) would violate data sovereignty and privacy.

### 2. Runtime Environment Detection
Using Electron's `app.isPackaged`:
- **When `app.isPackaged === false` (Dev / Source mode):**
  - Keep existing behavior: `userRoot` defaults to `<projectRoot>/user`.
- **When `app.isPackaged === true` (Packaged desktop release):**
  - Resources path: `path.join(process.resourcesPath, 'app')` or `app.getAppPath()`.
  - Writable user data directory: `path.join(app.getPath('userData'), 'user')` (or `app.getPath('userData')`).
  - First-run initialization: If `cv.json` does not exist in `userData`, automatically seed it from a clean default (or empty profile via [`createEmptyProfile()`](../core/editor.js:19)) rather than developer data.
  - Static loopback server: In [`apps/electron/main.js`](../apps/electron/main.js:35), resolve `/templates/` from `templatesRoot`, `dist/` from `distRoot`, and `/user/` from the persistent writable `userRoot`.

## System Architecture Diagram

```mermaid
flowchart TD
    subgraph Packaged Runtime
        App[Electron Binary / asar] -->|isPackaged: true| Detect[Path Resolver]
        Detect -->|Read-Only Resources| ResDir[app.getAppPath / resources]
        ResDir --> Dist[dist/ UI Bundle]
        ResDir --> Tpl[templates/*.html]
        
        Detect -->|Writable Storage| UserData[app.getPath 'userData']
        UserData --> Profile[userData/user/cv.json]
    end

    subgraph Internal Loopback Server
        Server[Loopback Server 127.0.0.1:ephemeral]
        Server -->|Serve GET /templates| Tpl
        Server -->|Serve GET /| Dist
        Server -->|Serve GET /user| Profile
    end

    subgraph Renderer & IPC
        Win[BrowserWindow / WebUI] -->|Fetch /| Server
        Win -->|IPC: profile:read / profile:write| MainIPC[Main Process IPC Handlers]
        MainIPC -->|Direct I/O| Profile
    end
```

## Packaging Strategy: `electron-builder`

### Packaging Tooling
[`electron-builder`](../package.json) is selected as the industry-standard builder for Electron apps supporting multi-platform outputs and metadata management.

### Target Formats
1. **Linux:**
   - Primary: **AppImage** (single self-contained executable running across all major Linux distributions without installation).
   - Optional: `.deb` package.
2. **Windows:**
   - Primary: **NSIS Installer** (standard user-friendly setup wizard, per-user install without admin privileges).
   - Secondary: **Portable `.exe`** (run directly from USB or local folder without installation).
3. **macOS:**
   - **Deferred:** Requires Apple Developer ID certificates ($99/yr) and notarization pipelines to avoid Gatekeeper quarantine.

### Code Signing & Security
- **Code Signing:** Explicitly deferred for initial releases.
  - Windows SmartScreen warnings and Linux execution permission requirements will be clearly documented in [`docs/desktop.md`](./desktop.md).
- **Bundle Hygiene:**
  - Strict exclusion filters in builder configuration to ensure local user secrets, development configs, tests, and temporary files in `user/` are omitted.

## Step 5 Implementation Tasks Breakdown

1. **Path Resolution & UserData Refactoring:**
   - Update [`apps/electron/main.js`](../apps/electron/main.js) to resolve `distRoot`, `templatesRoot`, and `userRoot` dynamically based on `app.isPackaged`.
   - Implement first-run profile seeding in `app.getPath('userData')`.
2. **Packaging Configuration:**
   - Add `electron-builder` to `devDependencies` in [`package.json`](../package.json).
   - Configure build options (`appId: "com.typocv.app"`, productName, file inclusions/exclusions, icons, and artifact target outputs).
   - Add package scripts: `npm run dist:linux` and `npm run dist:win`.
3. **Packaging Build & Smoke Verification:**
   - Build Linux AppImage in the environment.
   - Run the packaged binary with synthetic profile tests (verifying preview, save, export HTML/PDF).
4. **Documentation & Release Instructions:**
   - Document release build steps, asset locations, and user installation instructions in [`docs/desktop.md`](./desktop.md) and [`readme.md`](../readme.md).
   - Update roadmap status upon passing smoke verification.
