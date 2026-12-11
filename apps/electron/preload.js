const { contextBridge } = require('electron');

// Minimal bridge for Phase 6 Step 1. Local user/ file I/O (Step 2) and
// weasyprint PDF export (Step 3) are intentionally not exposed here yet.
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform
});
