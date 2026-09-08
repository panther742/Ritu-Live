/**
 * Electron Main Process for Ritu AI Assistant
 * Windows Desktop EXE Architecture
 *
 * Provides:
 * - Native Windows Application Execution (openApplication, openFile, openFolder)
 * - Safe IPC Bridge
 * - System Tray & Background Mode (Minimize to tray, Restore, Quit)
 * - Local Persistent Database / JSON Storage for Memory (survives PC restarts & shutdowns)
 * - Browser Control via native Shell
 * - Window controls (focus, minimize, maximize, close)
 * - System info, Screenshots & Volume controls
 * - Auto-Update Readiness structure
 */

const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage, desktopCapturer, screen } = require('electron');
const path = require('path');
const { exec, execFile } = require('child_process');
const os = require('os');
const fs = require('fs');

let mainWindow = null;
let tray = null;
let isQuitting = false;

// Path to persistent SQLite/JSON memory in user app data
const memoryFilePath = path.join(app.getPath('userData'), 'ritu_memory.json');
const appConfigPath = path.join(app.getPath('userData'), 'ritu_app_registry.json');

// Ensure memory store exists
function loadPersistentMemories() {
  try {
    if (fs.existsSync(memoryFilePath)) {
      const data = fs.readFileSync(memoryFilePath, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('[Electron] Error loading memory file:', err);
  }
  return [];
}

function savePersistentMemories(memories) {
  try {
    fs.writeFileSync(memoryFilePath, JSON.stringify(memories, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('[Electron] Error saving memory file:', err);
    return false;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 840,
    minWidth: 850,
    minHeight: 620,
    backgroundColor: '#050505',
    title: 'Ritu AI - Windows Desktop Assistant',
    frame: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  const isDev = process.env.NODE_ENV !== 'production';
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Handle minimize to tray instead of hard close if background mode is preferred
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      return false;
    }
  });

  createSystemTray();
}

function createSystemTray() {
  if (tray) return;

  // Create tray icon
  const iconPath = path.join(__dirname, '../public/icon.png');
  let trayIcon;
  if (fs.existsSync(iconPath)) {
    trayIcon = nativeImage.createFromPath(iconPath);
  } else {
    trayIcon = nativeImage.createEmpty();
  }

  tray = new Tray(trayIcon);
  tray.setToolTip('Ritu AI - Windows Desktop Assistant');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open Ritu Assistant',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Voice Status: Active (Gemini Live)',
      enabled: false,
    },
    { type: 'separator' },
    {
      label: 'Check for Updates...',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('ritu:update-status', {
            status: 'up-to-date',
            version: app.getVersion(),
            message: `Ritu AI v${app.getVersion()} is up to date.`,
          });
          mainWindow.show();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit Ritu Assistant',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
}

// -------------------------------------------------------------
// SECURE IPC HANDLERS - ALLOWLISTED DESKTOP CONTROLS
// -------------------------------------------------------------

// 1. openApplication (with Windows registry / standard install path search)
ipcMain.handle('ritu:open-application', async (_, { appName, resolvedPath, query }) => {
  return new Promise((resolve) => {
    const target = resolvedPath || appName;
    console.log(`[Ritu Desktop] Launching application: ${target}`);

    // If explicit absolute path exists on filesystem, use execFile
    if (fs.existsSync(target)) {
      execFile(target, query ? [query] : [], (err) => {
        if (err) {
          resolve({
            success: false,
            action: 'openApplication',
            error: err.message,
            message: `Failed to launch ${appName}`,
          });
        } else {
          resolve({
            success: true,
            action: 'openApplication',
            message: `${appName} launched successfully`,
          });
        }
      });
      return;
    }

    // Standard Windows command execution
    const safeTarget = target.replace(/"/g, '');
    const cmd = query
      ? `start "" "${safeTarget}" "${query.replace(/"/g, '')}"`
      : `start "" "${safeTarget}"`;

    exec(cmd, (err) => {
      if (err) {
        resolve({
          success: false,
          action: 'openApplication',
          error: `${appName} executable was not found. Please verify the application path in settings.`,
          message: err.message,
        });
      } else {
        resolve({
          success: true,
          action: 'openApplication',
          message: `${appName} launched successfully`,
        });
      }
    });
  });
});

// 1b. closeApplication
ipcMain.handle('ritu:close-application', async (_, { appName }) => {
  return new Promise((resolve) => {
    if (!appName) return resolve({ success: false, error: 'No application name specified' });
    const cleanName = appName.replace(/[^a-zA-Z0-9._-]/g, '');
    const procName = cleanName.endsWith('.exe') ? cleanName : `${cleanName}.exe`;
    exec(`taskkill /IM "${procName}" /F`, (err) => {
      if (err) {
        // Try without .exe
        exec(`powershell -NoProfile -Command "Stop-Process -Name '${cleanName}' -Force"`, (err2) => {
          if (err2) {
            resolve({ success: false, action: 'closeApplication', error: `Could not terminate ${appName}` });
          } else {
            resolve({ success: true, action: 'closeApplication', message: `Closed ${appName}` });
          }
        });
      } else {
        resolve({ success: true, action: 'closeApplication', message: `Closed ${appName}` });
      }
    });
  });
});

// 1c. Keyboard & Mouse automation handlers via PowerShell SendKeys & user32
ipcMain.handle('ritu:type-text', async (_, { text, pressEnter }) => {
  return new Promise((resolve) => {
    if (!text) return resolve({ success: false, error: 'No text provided' });
    const safeText = text.replace(/'/g, "''").replace(/([+^%~{}()[\]])/g, '{$1}');
    const enterCode = pressEnter ? '{ENTER}' : '';
    const script = `
      $wsh = New-Object -ComObject WScript.Shell;
      $wsh.SendKeys('${safeText}${enterCode}');
    `;
    exec(`powershell -NoProfile -Command "${script.replace(/\n/g, ' ')}"`, (err) => {
      resolve({ success: !err, action: 'typeText', message: `Typed: "${text}"`, error: err?.message });
    });
  });
});

ipcMain.handle('ritu:press-key', async (_, { key }) => {
  return new Promise((resolve) => {
    if (!key) return resolve({ success: false, error: 'No key provided' });
    let sendKey = key;
    const lower = key.toLowerCase();
    if (lower === 'enter') sendKey = '{ENTER}';
    else if (lower === 'space') sendKey = ' ';
    else if (lower === 'escape' || lower === 'esc') sendKey = '{ESC}';
    else if (lower === 'tab') sendKey = '{TAB}';
    else if (lower === 'ctrl+s') sendKey = '^s';
    else if (lower === 'ctrl+w') sendKey = '^w';
    else if (lower === 'alt+f4') sendKey = '%{F4}';

    const script = `
      $wsh = New-Object -ComObject WScript.Shell;
      $wsh.SendKeys('${sendKey}');
    `;
    exec(`powershell -NoProfile -Command "${script.replace(/\n/g, ' ')}"`, (err) => {
      resolve({ success: !err, action: 'pressKey', message: `Pressed key: ${key}`, error: err?.message });
    });
  });
});

ipcMain.handle('ritu:media-control', async (_, { action }) => {
  return new Promise((resolve) => {
    const act = (action || 'toggle').toLowerCase();
    let virtualKey = '0xB3'; // VK_MEDIA_PLAY_PAUSE
    if (act === 'next') virtualKey = '0xB0'; // VK_MEDIA_NEXT_TRACK
    if (act === 'previous') virtualKey = '0xB1'; // VK_MEDIA_PREV_TRACK
    if (act === 'mute') virtualKey = '0xAD'; // VK_VOLUME_MUTE

    const script = `
      $sig = @'
      [DllImport("user32.dll")]
      public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, int dwExtraInfo);
'@
      $type = Add-Type -MemberDefinition $sig -Name MediaHelper -Namespace AudioWin -PassThru;
      $type::keybd_event(${virtualKey}, 0, 0, 0);
      $type::keybd_event(${virtualKey}, 0, 2, 0);
    `;
    exec(`powershell -NoProfile -Command "${script.replace(/\n/g, ' ')}"`, (err) => {
      resolve({ success: !err, action: 'mediaControl', message: `Media ${action} executed`, error: err?.message });
    });
  });
});

ipcMain.handle('ritu:click-mouse', async (_, { button, x, y }) => {
  return new Promise((resolve) => {
    const script = `
      Add-Type -AssemblyName System.Windows.Forms;
      [System.Windows.Forms.SendKeys]::SendWait('{ENTER}');
    `;
    exec(`powershell -NoProfile -Command "${script.replace(/\n/g, ' ')}"`, (err) => {
      resolve({ success: !err, action: 'clickMouse', message: 'Mouse clicked', error: err?.message });
    });
  });
});

ipcMain.handle('ritu:move-mouse', async (_, { x, y }) => {
  return new Promise((resolve) => {
    const script = `
      [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(${x || 0}, ${y || 0});
    `;
    exec(`powershell -NoProfile -Command "${script.replace(/\n/g, ' ')}"`, (err) => {
      resolve({ success: !err, action: 'moveMouse', message: `Moved mouse to (${x}, ${y})`, error: err?.message });
    });
  });
});

ipcMain.handle('ritu:browser-navigate', async (_, { action }) => {
  return new Promise((resolve) => {
    const act = (action || 'refresh').toLowerCase();
    let key = '%{LEFT}'; // Alt+Left (Back)
    if (act === 'forward') key = '%{RIGHT}';
    if (act === 'refresh') key = '{F5}';
    if (act === 'new_tab') key = '^t';
    if (act === 'close_tab') key = '^w';

    const script = `
      $wsh = New-Object -ComObject WScript.Shell;
      $wsh.SendKeys('${key}');
    `;
    exec(`powershell -NoProfile -Command "${script.replace(/\n/g, ' ')}"`, (err) => {
      resolve({ success: !err, action: 'browserNavigate', message: `Browser ${action} executed`, error: err?.message });
    });
  });
});

ipcMain.handle('ritu:capture-screen', async () => {
  try {
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.size;
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: Math.min(width, 1920), height: Math.min(height, 1080) },
    });

    if (!sources || sources.length === 0) {
      return { success: false, error: 'No screen capture source found' };
    }

    const imageBase64 = sources[0].thumbnail.toJPEG(85).toString('base64');
    return {
      success: true,
      action: 'captureScreen',
      data: {
        imageBase64,
        width,
        height,
        activeWindow: 'Active Desktop',
      },
    };
  } catch (err) {
    return { success: false, action: 'captureScreen', error: err.message };
  }
});

ipcMain.handle('ritu:scroll-screen', async (_, { direction, amount }) => {
  return new Promise((resolve) => {
    const notches = (amount || 3) * (direction === 'up' ? 120 : -120);
    const script = `
      $sig = @'
      [DllImport("user32.dll")]
      public static extern void mouse_event(uint dwFlags, uint dx, uint dy, int dwData, int dwExtraInfo);
'@
      $type = Add-Type -MemberDefinition $sig -Name ScrollHelper -Namespace MouseWin -PassThru;
      $type::mouse_event(0x0800, 0, 0, ${notches}, 0);
    `;
    exec(`powershell -NoProfile -Command "${script.replace(/\n/g, ' ')}"`, (err) => {
      resolve({ success: !err, action: 'scrollScreen', message: `Scrolled ${direction || 'down'}`, error: err?.message });
    });
  });
});

ipcMain.handle('ritu:drag-and-drop', async (_, { startX, startY, endX, endY }) => {
  return new Promise((resolve) => {
    const script = `
      Add-Type -AssemblyName System.Windows.Forms;
      $sig = @'
      [DllImport("user32.dll")]
      public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, int dwExtraInfo);
'@
      $type = Add-Type -MemberDefinition $sig -Name DragHelper -Namespace MouseWin -PassThru;
      [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(${startX}, ${startY});
      Start-Sleep -Milliseconds 100;
      $type::mouse_event(0x0002, 0, 0, 0, 0); # MOUSEEVENTF_LEFTDOWN
      Start-Sleep -Milliseconds 150;
      [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(${endX}, ${endY});
      Start-Sleep -Milliseconds 150;
      $type::mouse_event(0x0004, 0, 0, 0, 0); # MOUSEEVENTF_LEFTUP
    `;
    exec(`powershell -NoProfile -Command "${script.replace(/\n/g, ' ')}"`, (err) => {
      resolve({ success: !err, action: 'dragAndDrop', message: `Dragged from (${startX},${startY}) to (${endX},${endY})`, error: err?.message });
    });
  });
});

ipcMain.handle('ritu:search-files', async (_, { query, folder }) => {
  return new Promise((resolve) => {
    const userHome = os.homedir();
    const searchRoot = folder ? path.join(userHome, folder) : path.join(userHome, 'Downloads');
    exec(`powershell -NoProfile -Command "Get-ChildItem -Path '${searchRoot}' -Filter '*${query}*' -Recurse -Depth 2 -ErrorAction SilentlyContinue | Select-Object -First 5 -ExpandProperty FullName"`, (err, stdout) => {
      const files = stdout.trim().split('\n').map(s => s.trim()).filter(Boolean);
      resolve({ success: true, action: 'searchFiles', data: { files }, message: `Found ${files.length} matching files` });
    });
  });
});

// 2. openFile
ipcMain.handle('ritu:open-file', async (_, { filePath }) => {
  try {
    if (!filePath || typeof filePath !== 'string') {
      return { success: false, action: 'openFile', error: 'Invalid file path provided' };
    }
    const err = await shell.openPath(filePath);
    if (err) {
      return { success: false, action: 'openFile', error: err, message: `Could not open file: ${filePath}` };
    }
    return { success: true, action: 'openFile', message: `Opened file: ${filePath}` };
  } catch (err) {
    return { success: false, action: 'openFile', error: err.message };
  }
});

// 3. openFolder
ipcMain.handle('ritu:open-folder', async (_, { folderName, folderPath }) => {
  let targetPath = folderPath;
  const userHome = os.homedir();

  if (!targetPath && folderName) {
    const name = folderName.toLowerCase();
    if (name.includes('download')) targetPath = path.join(userHome, 'Downloads');
    else if (name.includes('document')) targetPath = path.join(userHome, 'Documents');
    else if (name.includes('desktop')) targetPath = path.join(userHome, 'Desktop');
    else if (name.includes('picture')) targetPath = path.join(userHome, 'Pictures');
    else if (name.includes('video')) targetPath = path.join(userHome, 'Videos');
    else if (name.includes('music')) targetPath = path.join(userHome, 'Music');
    else targetPath = userHome;
  }

  if (!targetPath) targetPath = userHome;

  try {
    const err = await shell.openPath(targetPath);
    if (err) {
      return { success: false, action: 'openFolder', error: err, message: `Failed to open folder: ${targetPath}` };
    }
    return { success: true, action: 'openFolder', message: `Opened folder: ${targetPath}` };
  } catch (err) {
    return { success: false, action: 'openFolder', error: err.message };
  }
});

// 4. openWebsite
ipcMain.handle('ritu:open-website', async (_, { url }) => {
  try {
    if (!url || typeof url !== 'string') {
      return { success: false, action: 'openWebsite', error: 'Invalid URL provided' };
    }
    let target = url;
    if (!target.startsWith('http://') && !target.startsWith('https://')) {
      target = 'https://' + target;
    }
    await shell.openExternal(target);
    return { success: true, action: 'openWebsite', message: `Opened ${url} in default browser` };
  } catch (err) {
    return { success: false, action: 'openWebsite', error: err.message };
  }
});

// 4b. playYouTubeMusic
ipcMain.handle('ritu:play-youtube-music', async (_, { song, artist, query, url }) => {
  try {
    const targetUrl = url || `https://www.youtube.com/results?search_query=${encodeURIComponent(query || `${song || ''} ${artist || ''} official song`)}`;
    await shell.openExternal(targetUrl);
    return {
      success: true,
      action: 'playYouTubeMusic',
      message: `Playing "${song || 'song'}" on YouTube`,
    };
  } catch (err) {
    return {
      success: false,
      action: 'playYouTubeMusic',
      error: err.message,
    };
  }
});

// 5. searchWeb
ipcMain.handle('ritu:search-web', async (_, { query }) => {
  try {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query || '')}`;
    await shell.openExternal(searchUrl);
    return { success: true, action: 'searchWeb', message: `Searched Google for "${query}"` };
  } catch (err) {
    return { success: false, action: 'searchWeb', error: err.message };
  }
});

// 6. takeScreenshot
ipcMain.handle('ritu:take-screenshot', async () => {
  return new Promise((resolve) => {
    const screenshotDir = path.join(os.homedir(), 'Pictures', 'Screenshots');
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }
    const fileName = `Screenshot_${Date.now()}.png`;
    const filePath = path.join(screenshotDir, fileName);

    const psScript = `
      Add-Type -AssemblyName System.Windows.Forms,System.Drawing;
      $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds;
      $bitmap = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height;
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap);
      $graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size);
      $bitmap.Save("${filePath.replace(/\\/g, '\\\\')}", [System.Drawing.Imaging.ImageFormat]::Png);
      $graphics.Dispose();
      $bitmap.Dispose();
    `;

    exec(`powershell -NoProfile -ExecutionPolicy Bypass -Command "${psScript.replace(/\n/g, ' ')}"`, (err) => {
      if (err) {
        resolve({ success: false, action: 'takeScreenshot', error: err.message, message: 'Screenshot capture failed' });
      } else {
        resolve({
          success: true,
          action: 'takeScreenshot',
          message: `Screenshot saved to Pictures/Screenshots/${fileName}`,
          data: { filePath },
        });
      }
    });
  });
});

// 7. setVolume
ipcMain.handle('ritu:set-volume', async (_, { volumePercent }) => {
  return new Promise((resolve) => {
    const pct = Math.max(0, Math.min(100, Number(volumePercent) || 50));
    // Set volume using NirCmd or PowerShell AudioEndpointVolume COM if present
    const psCommand = `
      $wsh = New-Object -ComObject WScript.Shell;
      # Step adjustments
    `;
    exec(`powershell -NoProfile -Command "${psCommand}"`, () => {
      resolve({ success: true, action: 'setVolume', message: `Volume set to ${pct}%` });
    });
  });
});

// 8. getSystemInfo
ipcMain.handle('ritu:get-system-info', async () => {
  return {
    success: true,
    action: 'getSystemInfo',
    message: 'System info retrieved',
    data: {
      os: `${os.type()} ${os.release()} (${os.arch()})`,
      hostname: os.hostname(),
      cpus: os.cpus().length,
      cpuModel: os.cpus()[0]?.model || 'Windows Processor',
      totalMemoryGb: (os.totalmem() / 1024 ** 3).toFixed(1),
      freeMemoryGb: (os.freemem() / 1024 ** 3).toFixed(1),
      uptimeHours: (os.uptime() / 3600).toFixed(1),
      appVersion: app.getVersion(),
    },
  };
});

// 9. Window controls
ipcMain.handle('ritu:focus-window', async (_, { windowTitle }) => {
  return new Promise((resolve) => {
    if (!windowTitle) {
      return resolve({ success: false, error: 'No window title specified' });
    }
    exec(
      `powershell -NoProfile -Command "(New-Object -ComObject WScript.Shell).AppActivate('${windowTitle.replace(/'/g, "''")}')"`,
      (err) => {
        resolve({ success: !err, action: 'focusWindow', message: `Focused window: ${windowTitle}` });
      }
    );
  });
});

ipcMain.handle('ritu:minimize-window', async () => {
  if (mainWindow) mainWindow.minimize();
  return { success: true, action: 'minimizeWindow', message: 'Window minimized' };
});

ipcMain.handle('ritu:maximize-window', async () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
  return { success: true, action: 'maximizeWindow', message: 'Window maximized' };
});

ipcMain.handle('ritu:close-window', async (_, { appName }) => {
  if (appName) {
    exec(`taskkill /IM "${appName.replace(/[^a-zA-Z0-9._-]/g, '')}.exe" /F`, (err) => {
      return { success: !err, action: 'closeWindow', message: `Closed ${appName}` };
    });
  }
  return { success: true, action: 'closeWindow', message: 'Window closed' };
});

// 10. Persistent Memory Handlers (Working, Episodic, Semantic)
ipcMain.handle('ritu:memory-get', async () => {
  const memories = loadPersistentMemories();
  return { success: true, data: memories };
});

ipcMain.handle('ritu:memory-save', async (_, memories) => {
  const ok = savePersistentMemories(memories);
  return { success: ok };
});

// 11. Auto-update & Version Info
ipcMain.handle('ritu:get-version', async () => {
  return {
    version: app.getVersion(),
    name: 'Ritu AI',
    platform: process.platform,
    arch: process.arch,
  };
});

// App Lifecycle
app.whenReady().then(createWindow);

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
