const { app, BrowserWindow } = require('electron');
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
