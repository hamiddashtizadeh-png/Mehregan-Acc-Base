const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  isPortable: true,
  platform: process.platform,
  versions: {
    electron: process.versions.electron || '',
    chrome: process.versions.chrome || '',
  },
});

contextBridge.exposeInMainWorld('mehreganDesktop', {
  isElectron: true,
  getServerUrlSync: () => {
    try {
      return ipcRenderer.sendSync('mehregan:get-server-url-sync') || '';
    } catch {
      return '';
    }
  },
  discoverServerUrl: () => ipcRenderer.invoke('mehregan:discover-server'),
  readOfflineDb: () => ipcRenderer.invoke('mehregan:read-offline-db'),
  writeOfflineDb: (jsonText) => ipcRenderer.invoke('mehregan:write-offline-db', String(jsonText || '')),
  getOfflineDbPath: () => ipcRenderer.invoke('mehregan:get-offline-db-path'),
});
