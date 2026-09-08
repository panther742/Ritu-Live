/**
 * Electron Preload Script for Ritu Desktop Assistant
 * Exposes a strictly allowlisted bridge to Windows native operations.
 * The renderer process NEVER executes arbitrary OS commands directly.
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktopApp: true,

  // Application Launching & Lifecycle
  openApplication: (appName, resolvedPath, query) =>
    ipcRenderer.invoke('ritu:open-application', { appName, resolvedPath, query }),

  closeApplication: (appName) =>
    ipcRenderer.invoke('ritu:close-application', { appName }),

  // Automation: Keyboard & Mouse
  typeText: (params) =>
    ipcRenderer.invoke('ritu:type-text', params),

  pressKey: (params) =>
    ipcRenderer.invoke('ritu:press-key', params),

  clickMouse: (params) =>
    ipcRenderer.invoke('ritu:click-mouse', params),

  moveMouse: (params) =>
    ipcRenderer.invoke('ritu:move-mouse', params),

  mediaControl: (params) =>
    ipcRenderer.invoke('ritu:media-control', params),

  browserNavigate: (params) =>
    ipcRenderer.invoke('ritu:browser-navigate', params),

  searchFiles: (params) =>
    ipcRenderer.invoke('ritu:search-files', params),

  // File System
  openFile: (filePath) =>
    ipcRenderer.invoke('ritu:open-file', { filePath }),

  openFolder: (folderName, folderPath) =>
    ipcRenderer.invoke('ritu:open-folder', { folderName, folderPath }),

  // Browser & Media Control
  openWebsite: (url) =>
    ipcRenderer.invoke('ritu:open-website', { url }),

  playYouTubeMusic: (params) =>
    ipcRenderer.invoke('ritu:play-youtube-music', params),

  searchWeb: (query) =>
    ipcRenderer.invoke('ritu:search-web', { query }),

  // System & Multimedia
  captureScreen: () =>
    ipcRenderer.invoke('ritu:capture-screen'),

  scrollScreen: (params) =>
    ipcRenderer.invoke('ritu:scroll-screen', params),

  dragAndDrop: (params) =>
    ipcRenderer.invoke('ritu:drag-and-drop', params),

  takeScreenshot: () =>
    ipcRenderer.invoke('ritu:take-screenshot'),

  setVolume: (volumePercent) =>
    ipcRenderer.invoke('ritu:set-volume', { volumePercent }),

  getSystemInfo: () =>
    ipcRenderer.invoke('ritu:get-system-info'),

  // Window Controls
  focusWindow: (params) =>
    ipcRenderer.invoke('ritu:focus-window', params),

  minimizeWindow: (params) =>
    ipcRenderer.invoke('ritu:minimize-window', params),

  maximizeWindow: (params) =>
    ipcRenderer.invoke('ritu:maximize-window', params),

  closeWindow: (params) =>
    ipcRenderer.invoke('ritu:close-window', params),

  // Persistent Memory Storage (Working, Episodic, Semantic)
  getMemories: () =>
    ipcRenderer.invoke('ritu:memory-get'),

  saveMemories: (memories) =>
    ipcRenderer.invoke('ritu:memory-save', memories),

  // Version & Updates
  getVersion: () =>
    ipcRenderer.invoke('ritu:get-version'),

  onUpdateStatus: (callback) => {
    const subscription = (_, data) => callback(data);
    ipcRenderer.on('ritu:update-status', subscription);
    return () => ipcRenderer.removeListener('ritu:update-status', subscription);
  },
});
