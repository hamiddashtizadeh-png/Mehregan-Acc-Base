/**
 * Mehregan ERP - Standalone & Isolated Electron Desktop Entry Point
 * سامانه حسابداری و مدیریت سازمانی مهرگان - اجرای مستقل دسکتاپ بدون وابستگی به مرورگر
 */

const { app, BrowserWindow, Menu, shell, dialog, session } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { pathToFileURL } = require('url');
const { spawn, execFileSync } = require('child_process');

const APP_ROOT = __dirname;
const DATA_DIR = path.join(APP_ROOT, '.mehregan-data');
const RUNTIME_PORT_FILE = path.join(DATA_DIR, 'runtime-port.json');
const SERVER_LOG_FILE = path.join(DATA_DIR, 'server.log');
const ELECTRON_LOG_FILE = path.join(DATA_DIR, 'electron.log');
const ICON_PATH_ICO = path.join(APP_ROOT, 'public', 'mehregan.ico');
const ICON_PATH_PNG = path.join(APP_ROOT, 'public', 'pwa-192x192.png');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function logElectron(msg) {
  try {
    fs.appendFileSync(ELECTRON_LOG_FILE, `[${new Date().toISOString()}] ${msg}\n`, 'utf8');
  } catch {
    // ignore log failures
  }
}

app.setName('MehreganERPDesktop');
if (typeof app.setAppUserModelId === 'function') {
  app.setAppUserModelId('ir.mehregan.erp.desktop.v2');
}
app.setPath('userData', path.join(DATA_DIR, 'electron-profile'));

let mainWindow = null;
let serverProcess = null;
let startedServerHere = false;
let resolvedServerUrl = null;

process.on('uncaughtException', (err) => {
  logElectron(`Uncaught exception: ${err?.stack || err}`);
});
process.on('unhandledRejection', (err) => {
  logElectron(`Unhandled rejection: ${err instanceof Error ? err.stack : String(err)}`);
});

function checkIdentity(baseUrl) {
  return new Promise((resolve) => {
    try {
      const req = http.get(`${baseUrl}/api/app-identity`, { timeout: 600 }, (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            resolve(Boolean(parsed && parsed.ok && parsed.app === 'mehregan-erp-suite'));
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

function findNodeExecutable() {
  const candidates = [
    process.env.MEHREGAN_NODE_EXE || '',
    path.join(APP_ROOT, 'runtime', process.platform === 'win32' ? 'node.exe' : 'node'),
    process.platform === 'win32' ? 'C:\\Program Files\\nodejs\\node.exe' : '/usr/local/bin/node',
    process.platform === 'win32' ? 'C:\\Program Files (x86)\\nodejs\\node.exe' : '/usr/bin/node',
    process.platform === 'win32' && process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Programs', 'node', 'node.exe')
      : '',
    process.platform === 'win32' && process.env.NVM_SYMLINK
      ? path.join(process.env.NVM_SYMLINK, 'node.exe')
      : '',
    process.platform === 'win32' && process.env.USERPROFILE
      ? path.join(process.env.USERPROFILE, 'scoop', 'shims', 'node.exe')
      : '',
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  if (process.platform === 'win32') {
    try {
      const out = execFileSync('where', ['node'], { encoding: 'utf8', windowsHide: true }).trim();
      const firstLine = out.split(/\r?\n/)[0];
      if (firstLine && fs.existsSync(firstLine)) return firstLine;
    } catch {
      // node not in PATH
    }
  }
  return null;
}

function readLauncherProfile() {
  try {
    const profileFile = path.join(DATA_DIR, 'launcher-profile.json');
    if (fs.existsSync(profileFile)) {
      const raw = JSON.parse(fs.readFileSync(profileFile, 'utf8'));
      if (raw && typeof raw === 'object') return raw;
    }
  } catch {
    // ignore malformed profile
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

  const profile = readLauncherProfile();
  const prefPort = String(process.env.MEHREGAN_PORT_PREF || (profile && profile.port) || '47831');
  const prefUrl = `http://127.0.0.1:${prefPort}`;
  if (await checkIdentity(prefUrl)) {
    return prefUrl;
  }

  try {
    if (fs.existsSync(RUNTIME_PORT_FILE)) {
      fs.unlinkSync(RUNTIME_PORT_FILE);
    }
  } catch {
    // ignore stale cleanup errors
  }

  const tsxLoader = path.join(APP_ROOT, 'node_modules', 'tsx', 'dist', 'loader.mjs');
  const tsxCli = path.join(APP_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  if (!fs.existsSync(tsxCli) && !fs.existsSync(tsxLoader)) {
    throw new Error('بسته‌های اجرایی برنامه یافت نشدند. لطفاً یک بار ویزارد نصب Mehregan-Setup-Wizard.bat را اجرا کنید.');
  }

  const systemNode = findNodeExecutable();
  const cmd = systemNode || process.execPath;
  const serverEntry = path.join(APP_ROOT, 'server.ts');
  const args = fs.existsSync(tsxLoader)
    ? ['--import', pathToFileURL(tsxLoader).href, serverEntry]
    : [tsxCli, serverEntry];

  const hasDist = fs.existsSync(path.join(APP_ROOT, 'dist', 'index.html'));
  const logOut = fs.openSync(SERVER_LOG_FILE, 'a');

  logElectron(`Spawning backend server via ${cmd} (${hasDist ? 'production' : 'dev'})`);
  startedServerHere = true;
  let spawnError = null;
  const serverEnv = {
    ...process.env,
    NODE_ENV: hasDist ? 'production' : 'development',
    MEHREGAN_STANDALONE: '1',
    MEHREGAN_AUTO_PORT: '1',
    MEHREGAN_PORT_PREF: prefPort,
    MEHREGAN_BIND_HOST:
      process.env.MEHREGAN_BIND_HOST ||
      (profile && profile.allowLan ? '0.0.0.0' : '127.0.0.1'),
  };
  if (systemNode) {
    delete serverEnv.ELECTRON_RUN_AS_NODE;
  } else {
    serverEnv.ELECTRON_RUN_AS_NODE = '1';
  }

  serverProcess = spawn(cmd, args, {
    cwd: APP_ROOT,
    windowsHide: true,
    shell: false,
    env: serverEnv,
    stdio: ['ignore', logOut, logOut],
  });
  serverProcess.on('error', (err) => {
    spawnError = err;
  });

  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    if (spawnError) {
      throw new Error(`خطا در اجرای سرور داخلی مهرگان: ${spawnError.message}`);
    }
    if (serverProcess && serverProcess.exitCode !== null) {
      let tail = '';
      try {
        if (fs.existsSync(SERVER_LOG_FILE)) {
          tail = fs.readFileSync(SERVER_LOG_FILE, 'utf8').trim().split(/\r?\n/).slice(-12).join('\n');
        }
      } catch {
        // ignore tail read error
      }
      throw new Error(
        `سرور داخلی مهرگان هنگام اجرا متوقف شد (کد ${serverProcess.exitCode}).` +
          (tail ? `\n\nجزئیات:\n${tail}` : '\nفایل .mehregan-data/server.log را بررسی کنید.')
      );
    }
    const candidate = readRuntimePortUrl();
    if (candidate && (await checkIdentity(candidate))) {
      resolvedServerUrl = candidate;
      return candidate;
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  throw new Error('سرور داخلی مهرگان در زمان مقرر آماده نشد.');
}

function getLoadingHtml() {
  const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8"><style>
  body { margin:0; height:100vh; display:flex; align-items:center; justify-content:center;
    background:#0f172a; color:#f8fafc; font-family:Tahoma,sans-serif; }
  .box { text-align:center; padding:32px; border-radius:20px; background:#1e293b; border:1px solid #334155; }
  .spin { width:36px; height:36px; margin:0 auto 16px; border:3px solid #334155;
    border-top-color:#06b6d4; border-radius:50%; animation:r .8s linear infinite; }
  @keyframes r { to { transform: rotate(360deg); } }
</style></head>
<body><div class="box"><div class="spin"></div><div style="font-size:15px;font-weight:bold;">در حال راه‌اندازی سامانه حسابداری مهرگان...</div><div style="font-size:12px;color:#94a3b8;margin-top:8px;">لطفاً چند لحظه صبر کنید</div></div></body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function createMainWindow() {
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
    show: true,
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
          click: () => mainWindow && mainWindow.webContents.print({ printBackground: true }),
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
  mainWindow.maximize();
  mainWindow.loadURL(getLoadingHtml());

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    logElectron(`did-fail-load (${errorCode}): ${errorDescription} on ${validatedURL}`);
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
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
  app.on('second-instance', async () => {
    logElectron('second-instance received');
    if (!mainWindow || mainWindow.isDestroyed()) {
      const w = createMainWindow();
      try {
        const url = resolvedServerUrl || (await ensureBackendServerRunning());
        if (w && !w.isDestroyed()) {
          await w.loadURL(url);
        }
      } catch (err) {
        logElectron(`second-instance recovery error: ${err instanceof Error ? err.message : String(err)}`);
      }
      return;
    }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    const win = createMainWindow();
    try {
      await session.defaultSession.clearStorageData({ storages: ['cookies'] });
      const serverUrl = await ensureBackendServerRunning();
      resolvedServerUrl = serverUrl;
      if (win && !win.isDestroyed()) {
        await win.loadURL(serverUrl);
      }
    } catch (err) {
      logElectron(`Startup failure: ${err instanceof Error ? err.stack : String(err)}`);
      dialog.showErrorBox(
        'خطا در راه‌اندازی مهرگان',
        err instanceof Error ? err.message : 'امکان راه‌اندازی سرور محلی وجود نداشت.'
      );
      app.quit();
    }

    app.on('activate', async () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        const w = createMainWindow();
        const serverUrl = resolvedServerUrl || (await ensureBackendServerRunning());
        if (w && !w.isDestroyed()) {
          await w.loadURL(serverUrl);
        }
      }
    });
  });
}

app.on('before-quit', () => {
  session.defaultSession.clearStorageData({ storages: ['cookies'] }).catch(() => {});
  stopChildServer();
});
app.on('window-all-closed', () => {
  stopChildServer();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
