const { contextBridge, ipcRenderer } = require('electron');

// Narrow bridge for Phase 6 Steps 2–3. Only the profile storage and export
// methods below are exposed to the renderer; raw `fs`, `ipcRenderer`, and
// `child_process` are never leaked. The main process validates paths,
// extensions, HTML input, and filesystem/PDF errors and returns
// { ok, ... } / { ok: true, cancelled: true } results instead of throwing.
// Export methods take the rendered HTML string from core/export.js
// `exportCv()` plus the artifact filename as a suggested save-dialog name;
// an explicit filePath skips the dialog (automated verification only).
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  readProfile: (filePath) => ipcRenderer.invoke('profile:read', filePath),
  writeProfile: (filePath, data) => ipcRenderer.invoke('profile:write', filePath, data),
  openProfileDialog: () => ipcRenderer.invoke('profile:openDialog'),
  saveProfileDialog: (suggestedName) => ipcRenderer.invoke('profile:saveDialog', suggestedName),
  exportHtml: (html, suggestedName, filePath) => ipcRenderer.invoke('export:html', { html, suggestedName, filePath }),
  exportPdf: (html, suggestedName, filePath) => ipcRenderer.invoke('export:pdf', { html, suggestedName, filePath })
});
