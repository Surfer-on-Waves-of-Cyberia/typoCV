const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const projectRoot = path.join(__dirname, '../..');
const distRoot = path.join(projectRoot, 'dist');
const templatesRoot = path.join(projectRoot, 'templates');
const userRoot = path.join(projectRoot, 'user');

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

const DEFAULT_PROFILE_PATH = path.join(userRoot, 'cv.json');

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
