/**
 * Mehregan ERP - Standalone & Isolated Electron Desktop Entry Point
 * سامانه حسابداری و مدیریت کسب‌وکار مهرگان - مدخل مستقل دسکتاپ بدون تداخل با سایر برنامه‌ها
 */

const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');

const APP_ROOT = __dirname;
const DATA_DIR = path.join(APP_ROOT, '.mehregan-data');
const RUNTIME_PORT_FILE = path.join(DATA_DIR, 'runtime-port.json');
const ICON_PATH_ICO = path.join(APP_ROOT, 'public', 'mehregan.ico');
const ICON_PATH_PNG = path.join(APP_ROOT, 'public', 'pwa-192x192.png');

// Isolate Electron identity & userData so other Electron apps NEVER block or share state with Mehregan
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
app.setName('MehreganERPDesktop');
if (typeof app.setAppUserModelId === 'function') {
  app.setAppUserModelId('ir.mehregan.erp.desktop.v2');
}
app.setPath('userData', path.join(DATA_DIR, 'electron-profile'));

let mainWindow = null;
let serverProcess = null;
let startedServerHere = false;

function checkIdentity(baseUrl) {
  return new Promise((resolve) => {
    try {
      const req = http.get(`${baseUrl}/api/app-identity`, { timeout: 1200 }, (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            resolve(parsed && parsed.ok && parsed.app === 'mehregan-erp-suite');
          } catch {
            resolve(false);
          }
        });
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
    } catch {
      resolve(false);
    }
  });
}

function readRuntimePortUrl() {
  try {
    if (fs.existsSync(RUNTIME_PORT_FILE)) {
      const info = JSON.parse(fs.readFileSync(RUNTIME_PORT_FILE, 'utf8'));
      if (info && info.url && info.app === 'mehregan-erp-suite') {
        return info.url;
      }
    }
  } catch {
    // ignore malformed discovery file
  }
  return null;
}

async function ensureBackendServerRunning() {
  if (process.env.MEHREGAN_SERVER_URL) {
    const ok = await checkIdentity(process.env.MEHREGAN_SERVER_URL);
    if (ok) return process.env.MEHREGAN_SERVER_URL;
  }

  const existingUrl = readRuntimePortUrl();
  if (existingUrl) {
    const ok = await checkIdentity(existingUrl);
    if (ok) return existingUrl;
  }

  // Spawn isolated backend server on dedicated port 47831 with auto-port fallback & static serving
  const tsxBin = path.join(
    APP_ROOT,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'tsx.cmd' : 'tsx'
  );
  const cmd = fs.existsSync(tsxBin) ? tsxBin : process.execPath;
  const args = fs.existsSync(tsxBin) ? ['server.ts'] : ['--import', 'tsx', 'server.ts'];

  startedServerHere = true;
  serverProcess = spawn(cmd, args, {
    cwd: APP_ROOT,
    windowsHide: true,
    shell: process.platform === 'win32' && cmd.endsWith('.cmd'),
    env: {
      ...process.env,
      NODE_ENV: fs.existsSync(path.join(APP_ROOT, 'dist')) ? 'production' : 'development',
      MEHREGAN_STANDALONE: '1',
      MEHREGAN_AUTO_PORT: '1',
      MEHREGAN_PORT_PREF: process.env.MEHREGAN_PORT_PREF || '47831',
    },
    stdio: 'ignore',
  });

  // Poll until Mehregan backend responds cleanly
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    const candidate = readRuntimePortUrl();
    if (candidate && (await checkIdentity(candidate))) {
      return candidate;
    }
    await new Promise((r) => setTimeout(r, 350));
  }

  throw new Error('سرور داخلی مهرگان در زمان مقرر آماده نشد.');
}

function createMainWindow(serverUrl) {
  const iconPath = fs.existsSync(ICON_PATH_ICO)
    ? ICON_PATH_ICO
    : fs.existsSync(ICON_PATH_PNG)
      ? ICON_PATH_PNG
      : undefined;

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    title: 'سامانه حسابداری و مدیریت سازمانی مهرگان',
    icon: iconPath,
    backgroundColor: '#0f172a',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const template = [
    {
      label: 'عملیات سیستم',
      submenu: [
        {
          label: 'تازه‌سازی صفحه (Reload)',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow && mainWindow.reload(),
        },
        {
          label: 'چاپ صفحه و اسناد (Print)',
          accelerator: 'CmdOrCtrl+P',
          click: () => mainWindow && mainWindow.webContents.send('trigger-print'),
        },
        { type: 'separator' },
        {
          label: 'خروج از مهرگان',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'نمایش',
      submenu: [
        { label: 'بزرگنمایی (Zoom In)', role: 'zoomIn' },
        { label: 'کوچک‌نمایی (Zoom Out)', role: 'zoomOut' },
        { label: 'اندازه واقعی (Reset Zoom)', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'تمام صفحه (Full Screen)', role: 'togglefullscreen' },
      ],
    },
    {
      label: 'راهنما و پشتیبانی',
      submenu: [
        {
          label: 'درباره سامانه مهرگان',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'سامانه حسابداری و مدیریت سازمانی مهرگان',
              message:
                'نسخه Enterprise Edition\nبرنامه‌نویس و مالک فنی: حمید دشتی‌زاده\nشماره پشتیبانی: 09171791315',
              buttons: ['بستن'],
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  mainWindow.loadURL(serverUrl);

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.maximize();
      mainWindow.show();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function stopChildServer() {
  if (startedServerHere && serverProcess && !serverProcess.killed) {
    try {
      serverProcess.kill();
    } catch {
      // ignore termination failure
    }
    serverProcess = null;
  }
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      const serverUrl = await ensureBackendServerRunning();
      createMainWindow(serverUrl);
    } catch (err) {
      dialog.showErrorBox(
        'خطا در راه‌اندازی مهرگان',
        err instanceof Error ? err.message : 'امکان راه‌اندازی سرور محلی وجود نداشت.'
      );
      app.quit();
    }

    app.on('activate', async () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        const serverUrl = await ensureBackendServerRunning();
        createMainWindow(serverUrl);
      }
    });
  });
}

app.on('before-quit', stopChildServer);
app.on('window-all-closed', () => {
  stopChildServer();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
