const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const projectRoot = path.join(__dirname, '../..');
const distRoot = path.join(projectRoot, 'dist');
const templatesRoot = path.join(projectRoot, 'templates');

// Phase 6 Step 5: packaged runs (app.isPackaged) bundle dist/ + templates/
// read-only inside the asar/AppImage, so writable user storage must live
// under app.getPath('userData')/user. Dev/source runs keep <projectRoot>/user
// exactly as in Steps 1-4. Recomputed on app ready (userData path is only
// reliable then); the try/catch guards early module load.
function resolveUserRoot() {
  if (app.isPackaged) {
    try {
      return path.join(app.getPath('userData'), 'user');
    } catch {
      return path.join(projectRoot, 'user');
    }
  }
  return path.join(projectRoot, 'user');
}

let userRoot = resolveUserRoot();
let DEFAULT_PROFILE_PATH = path.join(userRoot, 'cv.json');

// First-run seeding for packaged runs only: create a clean empty profile
// (mirrors createEmptyProfile() in core/editor.js; the CJS main process
// cannot reliably require the ESM core, and core/ must stay platform-
// agnostic). Never seeds from, or ships, the developer's user/cv.json.
function seedDefaultProfileIfNeeded() {
  if (!app.isPackaged) {
    return;
  }
  try {
    fs.mkdirSync(userRoot, { recursive: true });
    if (!fs.existsSync(DEFAULT_PROFILE_PATH)) {
      const cleanProfile = {
        schemaVersion: 1,
        locale: 'en',
        basics: { fullName: 'Your Name' },
        experience: [],
        education: [],
        projects: [],
        skills: [],
        languages: [],
        achievements: []
      };
      fs.writeFileSync(DEFAULT_PROFILE_PATH, JSON.stringify(cleanProfile, null, 2) + '\n', 'utf8');
    }
  } catch (err) {
    console.error(`Failed to seed default profile in ${userRoot}: ${err.message}`);
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

let staticServer = null;
let localUiUrl = null;

// The Shared Web UI fetches absolute paths such as /templates/*.html and
// /user/cv.json. Those fail under file:// (CORS, and absolute paths resolve
// to the filesystem root) and templates/ + user/ are not copied into dist/.
// Serving dist/ plus templates/ and user/ over loopback HTTP mirrors the
// Vite dev server without changing the UI or core code. GET/HEAD only,
// bound to 127.0.0.1 on an ephemeral port, with path-traversal checks.
function resolveRequestPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  let root;
  let relative;
  if (decoded.startsWith('/templates/')) {
    root = templatesRoot;
    relative = decoded.slice('/templates/'.length);
  } else if (decoded.startsWith('/user/')) {
    root = userRoot;
    relative = decoded.slice('/user/'.length);
  } else if (decoded === '/') {
    root = distRoot;
    relative = fs.existsSync(path.join(distRoot, 'ui/index.html'))
      ? 'ui/index.html'
      : 'index.html';
  } else {
    root = distRoot;
    relative = decoded.replace(/^\/+/, '');
  }

  const candidate = path.resolve(root, relative);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) {
    return null;
  }
  return candidate;
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end();
      return;
    }

    let pathname;
    try {
      pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }

    const filePath = resolveRequestPath(pathname);
    if (!filePath) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devUrl = process.env.ELECTRON_DEV_URL || process.env.VITE_DEV_SERVER_URL;

  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else if (localUiUrl) {
    mainWindow.loadURL(localUiUrl);
  } else {
    // No built UI found; loadFile surfaces a clear error page in the window.
    mainWindow.loadFile(path.join(distRoot, 'index.html'));
  }

  return mainWindow;
}

app.whenReady().then(async () => {
  userRoot = resolveUserRoot();
  DEFAULT_PROFILE_PATH = path.join(userRoot, 'cv.json');
  seedDefaultProfileIfNeeded();

  const devUrl = process.env.ELECTRON_DEV_URL || process.env.VITE_DEV_SERVER_URL;
  const distUiPath = path.join(distRoot, 'ui/index.html');
  const distIndexPath = path.join(distRoot, 'index.html');

  if (!devUrl && (fs.existsSync(distUiPath) || fs.existsSync(distIndexPath))) {
    staticServer = await startStaticServer();
    const entryPath = fs.existsSync(distUiPath) ? '/ui/index.html' : '/index.html';
    localUiUrl = 'http://127.0.0.1:' + staticServer.address().port + entryPath;
  }

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// ---------------------------------------------------------------------------
// Phase 6 Step 2: IPC handlers for JSON profile storage
// ---------------------------------------------------------------------------
// All filesystem access happens in the main process. The renderer only
// receives a narrow, validated API via preload.js (contextIsolation: true,
// nodeIntegration: false). Handlers never throw to the renderer; they return
// { ok: true, ... } or { ok: false, error: string } so the UI can surface a
// clear message and keep the current profile untouched on failure.

// DEFAULT_PROFILE_PATH is declared with userRoot above (Step 5) and refreshed on app ready.

function validateJsonPath(filePath) {
  if (typeof filePath !== 'string' || filePath.trim() === '') {
    return 'Path must be a non-empty string.';
  }
  if (path.extname(filePath).toLowerCase() !== '.json') {
    return 'Path must end with the .json extension.';
  }
  return null;
}

function resolveProfilePath(filePath) {
  if (filePath === undefined || filePath === null || filePath === '') {
    return DEFAULT_PROFILE_PATH;
  }
  return filePath;
}

ipcMain.handle('profile:read', async (_event, filePath) => {
  const targetPath = resolveProfilePath(filePath);
  const pathError = validateJsonPath(targetPath);
  if (pathError) {
    return { ok: false, error: pathError };
  }

  let raw;
  try {
    raw = await fs.promises.readFile(targetPath, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return { ok: false, error: `Profile file not found: ${targetPath}` };
    }
    return { ok: false, error: `Failed to read profile file: ${err.message}` };
  }

  try {
    const data = JSON.parse(raw);
    return { ok: true, data, path: targetPath };
  } catch (err) {
    return { ok: false, error: `Invalid JSON in profile file ${targetPath}: ${err.message}` };
  }
});

ipcMain.handle('profile:write', async (_event, filePath, data) => {
  const targetPath = resolveProfilePath(filePath);
  const pathError = validateJsonPath(targetPath);
  if (pathError) {
    return { ok: false, error: pathError };
  }

  let jsonStr;
  try {
    jsonStr = JSON.stringify(data, null, 2);
  } catch (err) {
    return { ok: false, error: `Failed to serialize profile to JSON: ${err.message}` };
  }
  if (typeof jsonStr !== 'string') {
    return { ok: false, error: 'Failed to serialize profile to JSON: value is not serializable.' };
  }

  try {
    await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.promises.writeFile(targetPath, jsonStr + '\n', 'utf8');
    return { ok: true, path: targetPath };
  } catch (err) {
    return { ok: false, error: `Failed to write profile file: ${err.message}` };
  }
});

ipcMain.handle('profile:openDialog', async (event) => {
  const { dialog } = require('electron');
  const win = BrowserWindow.fromWebContents(event.sender);
  const result = await dialog.showOpenDialog(win, {
    title: 'Open CV Profile',
    defaultPath: DEFAULT_PROFILE_PATH,
    filters: [{ name: 'JSON Files', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { ok: true, cancelled: true };
  }
  return { ok: true, cancelled: false, path: result.filePaths[0] };
});

ipcMain.handle('profile:saveDialog', async (event, suggestedName) => {
  const { dialog } = require('electron');
  const win = BrowserWindow.fromWebContents(event.sender);
  const defaultName = typeof suggestedName === 'string' && suggestedName.trim() !== ''
    ? suggestedName
    : 'cv.json';
  const defaultPath = path.join(userRoot, defaultName);
  const result = await dialog.showSaveDialog(win, {
    title: 'Save CV Profile',
    defaultPath,
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });
  if (result.canceled || !result.filePath) {
    return { ok: true, cancelled: true };
  }
  return { ok: true, cancelled: false, path: result.filePath };
});

// ---------------------------------------------------------------------------
// Phase 6 Step 3: IPC handlers for native HTML / PDF export
// ---------------------------------------------------------------------------
// The renderer passes the already-rendered HTML string produced by
// core/export.js `exportCv()` (plus the artifact filename as a suggested
// name); the main process never re-implements assembly/rendering. All
// filesystem access, save dialogs, and PDF generation happen here and
// handlers never throw: they return { ok: true, ... },
// { ok: true, cancelled: true } on dialog cancel, or
// { ok: false, error: string } so the UI can surface a clear message and
// keep the current profile/preview untouched.
//
// PDF engine: Electron's built-in `webContents.printToPDF()` (Chromium) is
// the primary engine — identical on Linux/Windows/macOS with no external
// dependencies (unlike weasyprint, which needs native GTK/Pango on
// Windows). The weasyprint CLI (same invocation as
// scripts/render_bridge.js) is only tried as a fallback when it is already
// available on PATH; printToPDF alone must be sufficient.
//
// An explicit `filePath` in the payload skips the save dialog (used by
// automated verification with temp paths); the UI never passes one, so
// interactive exports always go through the native dialog. Explicit paths
// are strictly validated; dialog paths get the expected extension appended
// if the user typed none/a different one.

function validateExportHtml(html, kind) {
  if (typeof html !== 'string' || html.trim() === '') {
    return `${kind} export failed: rendered HTML must be a non-empty string.`;
  }
  return null;
}

function sanitizeSuggestedName(suggestedName, fallback) {
  if (typeof suggestedName !== 'string' || suggestedName.trim() === '') {
    return fallback;
  }
  const cleaned = path.basename(suggestedName.trim()).replace(/[\\/]/g, '').trim();
  return cleaned || fallback;
}

function ensureExtension(filePath, ext) {
  return filePath.toLowerCase().endsWith(ext) ? filePath : filePath + ext;
}

function validateExportPath(filePath, ext, kind) {
  if (typeof filePath !== 'string' || filePath.trim() === '') {
    return `${kind} export failed: path must be a non-empty string.`;
  }
  if (path.extname(filePath).toLowerCase() !== ext) {
    return `${kind} export failed: path must end with the ${ext} extension: ${filePath}`;
  }
  return null;
}

async function resolveExportTarget(event, payload, ext, kind, filterName, title) {
  if (payload.filePath !== undefined && payload.filePath !== null && payload.filePath !== '') {
    const pathError = validateExportPath(payload.filePath, ext, kind);
    if (pathError) {
      return { error: pathError };
    }
    return { path: payload.filePath };
  }

  const fallbackName = ext === '.html' ? 'cv.html' : 'cv.pdf';
  const defaultName = ensureExtension(sanitizeSuggestedName(payload.suggestedName, fallbackName), ext);
  const win = BrowserWindow.fromWebContents(event.sender);
  const options = {
    title,
    defaultPath: path.join(userRoot, defaultName),
    filters: [{ name: filterName, extensions: [ext.slice(1)] }]
  };
  const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
  if (result.canceled || !result.filePath) {
    return { cancelled: true };
  }
  return { path: ensureExtension(result.filePath, ext) };
}

async function generatePdfViaPrintToPdf(html) {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'typocv-pdf-'));
  const tmpHtmlPath = path.join(tmpDir, 'export.html');
  let pdfWindow = null;
  try {
    await fs.promises.writeFile(tmpHtmlPath, html, 'utf8');
    pdfWindow = new BrowserWindow({
      show: false,
      width: 794,
      height: 1123,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false
      }
    });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Timed out loading rendered HTML for PDF export.'));
      }, 15000);
      pdfWindow.webContents.once('did-fail-load', (_event, code, description) => {
        clearTimeout(timer);
        reject(new Error(`Failed to load rendered HTML for PDF export (${code}): ${description}`));
      });
      pdfWindow.loadFile(tmpHtmlPath).then(() => {
        clearTimeout(timer);
        resolve();
      }).catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
    const pdf = await pdfWindow.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
    if (!pdf || pdf.length === 0) {
      throw new Error('printToPDF returned an empty PDF.');
    }
    return pdf;
  } finally {
    if (pdfWindow && !pdfWindow.isDestroyed()) {
      pdfWindow.destroy();
    }
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function generatePdfViaWeasyPrint(html) {
  const check = spawnSync('weasyprint', ['--version'], { encoding: 'utf8' });
  if (check.error || check.status !== 0) {
    return {
      ok: false,
      available: false,
      error: check.error
        ? `weasyprint is not available on PATH (${check.error.message}).`
        : `weasyprint exited with status ${check.status} on --version.`
    };
  }

  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'typocv-weasy-'));
  const tmpHtmlPath = path.join(tmpDir, 'export.html');
  const tmpPdfPath = path.join(tmpDir, 'export.pdf');
  try {
    await fs.promises.writeFile(tmpHtmlPath, html, 'utf8');
    const result = spawnSync('weasyprint', [tmpHtmlPath, tmpPdfPath], { encoding: 'utf8' });
    if (result.error) {
      throw result.error;
    }
    if (result.status !== 0) {
      const detail = (result.stderr || '').trim();
      throw new Error(detail || `weasyprint exited with status ${result.status}.`);
    }
    const pdf = await fs.promises.readFile(tmpPdfPath);
    if (!pdf || pdf.length === 0) {
      throw new Error('weasyprint produced an empty PDF.');
    }
    return { ok: true, available: true, pdf };
  } catch (err) {
    return { ok: false, available: true, error: err.message };
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

ipcMain.handle('export:html', async (event, payload) => {
  try {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'HTML export failed: export payload must be an object with rendered HTML.' };
    }
    const htmlError = validateExportHtml(payload.html, 'HTML');
    if (htmlError) {
      return { ok: false, error: htmlError };
    }

    const target = await resolveExportTarget(event, payload, '.html', 'HTML', 'HTML Files', 'Export HTML');
    if (target.cancelled) {
      return { ok: true, cancelled: true };
    }
    if (target.error) {
      return { ok: false, error: target.error };
    }

    try {
      await fs.promises.mkdir(path.dirname(target.path), { recursive: true });
      await fs.promises.writeFile(target.path, payload.html, 'utf8');
    } catch (err) {
      return { ok: false, error: `HTML export failed: failed to write HTML file: ${err.message}` };
    }
    return { ok: true, cancelled: false, path: target.path, bytes: Buffer.byteLength(payload.html, 'utf8') };
  } catch (err) {
    return { ok: false, error: `HTML export failed: ${err.message}` };
  }
});

ipcMain.handle('export:pdf', async (event, payload) => {
  try {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'PDF export failed: export payload must be an object with rendered HTML.' };
    }
    const htmlError = validateExportHtml(payload.html, 'PDF');
    if (htmlError) {
      return { ok: false, error: htmlError };
    }

    const target = await resolveExportTarget(event, payload, '.pdf', 'PDF', 'PDF Files', 'Export PDF');
    if (target.cancelled) {
      return { ok: true, cancelled: true };
    }
    if (target.error) {
      return { ok: false, error: target.error };
    }

    try {
      await fs.promises.mkdir(path.dirname(target.path), { recursive: true });
    } catch (err) {
      return { ok: false, error: `PDF export failed: failed to prepare export directory: ${err.message}` };
    }

    let printError = null;
    try {
      const pdf = await generatePdfViaPrintToPdf(payload.html);
      await fs.promises.writeFile(target.path, pdf);
      return { ok: true, cancelled: false, path: target.path, engine: 'printToPDF', bytes: pdf.length };
    } catch (err) {
      printError = err;
    }

    const fallback = await generatePdfViaWeasyPrint(payload.html);
    if (fallback.ok) {
      try {
        await fs.promises.writeFile(target.path, fallback.pdf);
      } catch (err) {
        return { ok: false, error: `PDF export failed: failed to write PDF file: ${err.message}` };
      }
      return { ok: true, cancelled: false, path: target.path, engine: 'weasyprint', bytes: fallback.pdf.length };
    }

    return {
      ok: false,
      error: `PDF export failed: ${printError ? printError.message : 'printToPDF failed'}; weasyprint fallback failed: ${fallback.error} Install WeasyPrint (see scripts/render_bridge.js) or retry the export — no PDF was written and your current profile is unchanged.`
    };
  } catch (err) {
    return { ok: false, error: `PDF export failed: ${err.message}` };
  }
});
