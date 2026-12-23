const { app, BrowserWindow, Menu, shell, ipcMain, session } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { pathToFileURL } = require('url');
const { spawn, execFileSync } = require('child_process');

const APP_TITLE_FA = 'سامانه حسابداری و مدیریت سازمانی مهرگان';
const APP_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(APP_ROOT, '.mehregan-data');
const RUNTIME_PORT_FILE = path.join(DATA_DIR, 'runtime-port.json');
const LAUNCHER_PROFILE_FILE = path.join(DATA_DIR, 'launcher-profile.json');
const SERVER_LOG_FILE = path.join(DATA_DIR, 'server.log');
const OFFLINE_DB_FILE = path.join(app.getPath('userData'), 'mehregan-offline-db.json');

let mainWindow = null;
let serverProcess = null;
let startedServerHere = false;
let resolvedServerUrl = null;

function checkIdentity(baseUrl) {
  return new Promise((resolve) => {
    if (!baseUrl) return resolve(false);
    try {
      const req = http.get(`${baseUrl}/api/app-identity`, { timeout: 700 }, (res) => {
        let body = '';
        res.on('data', (c) => {
          body += c;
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

function readLauncherProfile() {
  try {
    if (fs.existsSync(LAUNCHER_PROFILE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(LAUNCHER_PROFILE_FILE, 'utf8'));
      if (raw && typeof raw === 'object') {
        return raw;
      }
    }
  } catch {
    // ignore malformed profile
  }
  return null;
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
    // ignore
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
      // ignore
    }
  }
  return null;
}

async function discoverExistingServerUrl() {
  const profile = readLauncherProfile();
  const candidates = [
    process.env.MEHREGAN_SERVER_URL,
    readRuntimePortUrl(),
    profile && profile.port ? `http://127.0.0.1:${profile.port}` : null,
    'http://127.0.0.1:47831',
    'http://127.0.0.1:3000',
  ].filter(Boolean);

  const unique = [...new Set(candidates)];
  for (const url of unique) {
    if (await checkIdentity(url)) {
      resolvedServerUrl = url;
      return url;
    }
  }
  return null;
}

async function tryStartWorkspaceServerIfPresent() {
  const existing = await discoverExistingServerUrl();
  if (existing) return existing;

  if (app.isPackaged) {
    return null;
  }

  const serverEntry = path.join(APP_ROOT, 'server.ts');
  const tsxLoader = path.join(APP_ROOT, 'node_modules', 'tsx', 'dist', 'loader.mjs');
  const tsxCli = path.join(APP_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  if (!fs.existsSync(serverEntry) || (!fs.existsSync(tsxLoader) && !fs.existsSync(tsxCli))) {
    return null;
  }

  const systemNode = findNodeExecutable();
  const cmd = systemNode || process.execPath;
  const args = fs.existsSync(tsxLoader)
    ? ['--import', pathToFileURL(tsxLoader).href, serverEntry]
    : [tsxCli, serverEntry];

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const hasDist = fs.existsSync(path.join(APP_ROOT, 'dist', 'index.html'));
  const profile = readLauncherProfile();
  const prefPort = String(process.env.MEHREGAN_PORT_PREF || (profile && profile.port) || 47831);
  const bindHost =
    process.env.MEHREGAN_BIND_HOST ||
    (profile && profile.allowLan ? '0.0.0.0' : '127.0.0.1');

  const serverEnv = {
    ...process.env,
    NODE_ENV: hasDist ? 'production' : 'development',
    MEHREGAN_STANDALONE: '1',
    MEHREGAN_AUTO_PORT: '1',
    MEHREGAN_PORT_PREF: prefPort,
    MEHREGAN_BIND_HOST: bindHost,
  };
  if (systemNode) {
    delete serverEnv.ELECTRON_RUN_AS_NODE;
  } else {
    serverEnv.ELECTRON_RUN_AS_NODE = '1';
  }

  try {
    const logOut = fs.openSync(SERVER_LOG_FILE, 'a');
    startedServerHere = true;
    serverProcess = spawn(cmd, args, {
      cwd: APP_ROOT,
      windowsHide: true,
      shell: false,
      env: serverEnv,
      stdio: ['ignore', logOut, logOut],
    });

    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (serverProcess && serverProcess.exitCode !== null) {
        break;
      }
      const candidate = readRuntimePortUrl();
      if (candidate && (await checkIdentity(candidate))) {
        resolvedServerUrl = candidate;
        return candidate;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
  } catch {
    // fallback cleanly to offline portable UI
  }
  return null;
}

function registerIpcHandlers() {
  ipcMain.on('mehregan:get-server-url-sync', (event) => {
    event.returnValue = resolvedServerUrl || '';
  });

  ipcMain.handle('mehregan:discover-server', async () => {
    return await discoverExistingServerUrl();
  });

  ipcMain.handle('mehregan:get-offline-db-path', async () => OFFLINE_DB_FILE);

  ipcMain.handle('mehregan:read-offline-db', async () => {
    try {
      if (!fs.existsSync(OFFLINE_DB_FILE)) return null;
      return fs.readFileSync(OFFLINE_DB_FILE, 'utf8');
    } catch {
      return null;
    }
  });

  ipcMain.handle('mehregan:write-offline-db', async (_event, jsonText) => {
    try {
      const dir = path.dirname(OFFLINE_DB_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmp = `${OFFLINE_DB_FILE}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, String(jsonText || ''), 'utf8');
      fs.renameSync(tmp, OFFLINE_DB_FILE);
      return { ok: true, path: OFFLINE_DB_FILE };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function resolveWindowIcon() {
  const candidates = [
    path.join(__dirname, '..', 'dist', 'mehregan.ico'),
    path.join(__dirname, '..', 'public', 'mehregan.ico'),
    path.join(__dirname, '..', 'dist', 'pwa-512x512.png'),
    path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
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
<body><div class="box"><div class="spin"></div><div style="font-size:15px;font-weight:bold;">در حال راه‌اندازی سامانه حسابداری مهرگان...</div><div style="font-size:12px;color:#94a3b8;margin-top:8px;">اتصال به دیتابیس و آماده‌سازی میزکار</div></div></body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

async function createMainWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    title: APP_TITLE_FA,
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0f172a',
    icon: resolveWindowIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show();
    }
  });

  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
    if (mainWindow) {
      mainWindow.setTitle(APP_TITLE_FA);
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    if (url === 'about:blank' || url.startsWith('blob:') || url.startsWith('data:')) {
      return { action: 'allow' };
    }
    return { action: 'deny' };
  });

  mainWindow.loadURL(getLoadingHtml());

  try {
    await session.defaultSession.clearStorageData({ storages: ['cookies'] });
  } catch {
    // ignore cookie cleanup error
  }

  const serverUrl = await tryStartWorkspaceServerIfPresent();
  if (serverUrl && mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.loadURL(serverUrl);
  } else if (mainWindow && !mainWindow.isDestroyed()) {
    const distIndexPath = path.join(__dirname, '..', 'dist', 'index.html');
    await mainWindow.loadFile(distIndexPath);
  }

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

app.whenReady().then(async () => {
  app.setName(APP_TITLE_FA);
  if (typeof app.setAppUserModelId === 'function') {
    app.setAppUserModelId('ir.mehregan.erp.portable');
  }
  registerIpcHandlers();
  await createMainWindow();

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
    }
  });
});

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
