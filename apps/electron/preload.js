const { contextBridge, ipcRenderer } = require('electron');

// Narrow bridge for Phase 6 Step 2. Only the profile storage methods below
// are exposed to the renderer; raw `fs` and `ipcRenderer` are never leaked.
// The main process validates paths, extensions, JSON, and filesystem errors
// and returns { ok, ... } results instead of throwing.
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  readProfile: (filePath) => ipcRenderer.invoke('profile:read', filePath),
  writeProfile: (filePath, data) => ipcRenderer.invoke('profile:write', filePath, data),
  openProfileDialog: () => ipcRenderer.invoke('profile:openDialog'),
  saveProfileDialog: (suggestedName) => ipcRenderer.invoke('profile:saveDialog', suggestedName)
});
