const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1380,
    height: 850,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  // Load shared web UI index.html
  mainWindow.loadFile(path.join(__dirname, '../ui/index.html'));
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC handlers for local file operations & PDF rendering
ipcMain.handle('read-profile', async (event, filePath) => {
  const target = filePath ? path.resolve(filePath) : path.resolve('user/cv.json');
  if (!fs.existsSync(target)) {
    throw new Error(`Profile not found at ${target}`);
  }
  return fs.readFileSync(target, 'utf8');
});

ipcMain.handle('write-profile', async (event, filePath, content) => {
  const target = filePath ? path.resolve(filePath) : path.resolve('user/cv.json');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
  return { success: true, path: target };
});

ipcMain.handle('export-pdf', async (event, { htmlContent, outPath, templateName, locale }) => {
  const outDir = path.resolve('user/out');
  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(outDir, `cv_${templateName}_${locale}.html`);
  const pdfPath = outPath ? path.resolve(outPath) : path.join(outDir, `cv_${templateName}_${locale}.pdf`);

  fs.writeFileSync(htmlPath, htmlContent, 'utf8');

  try {
    const res = spawnSync('weasyprint', [htmlPath, pdfPath], { encoding: 'utf8' });
    if (res.error) {
      throw res.error;
    }
    if (res.status !== 0) {
      throw new Error(`weasyprint exited with status ${res.status}: ${res.stderr}`);
    }
    return { success: true, pdfPath };
  } catch (err) {
    throw new Error(`Failed to generate local PDF via weasyprint: ${err.message}`);
  }
});
