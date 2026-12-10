const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  readProfile: (filePath) => ipcRenderer.invoke('read-profile', filePath),
  writeProfile: (filePath, content) => ipcRenderer.invoke('write-profile', filePath, content),
  exportPdf: (options) => ipcRenderer.invoke('export-pdf', options)
});
