/**
 * Mehregan ERP - Isolated Zero-Conflict Windows & Desktop Launcher
 * اجراکننده کاملاً ایزوله و بی‌صدا برای مهرگان بدون تداخل با سایر برنامه‌ها و پورت‌ها
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn, execFileSync } = require('child_process');

const APP_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(APP_ROOT, '.mehregan-data');
const RUNTIME_PORT_FILE = path.join(DATA_DIR, 'runtime-port.json');
const SERVER_LOG_FILE = path.join(DATA_DIR, 'server.log');
const BROWSER_PROFILE_DIR = path.join(DATA_DIR, 'browser-profile');
const PREFERRED_PORT = Number(process.env.MEHREGAN_PORT_PREF || 47831);

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(BROWSER_PROFILE_DIR)) {
  fs.mkdirSync(BROWSER_PROFILE_DIR, { recursive: true });
}

function checkIdentity(baseUrl) {
  return new Promise((resolve) => {
    try {
      const req = http.get(`${baseUrl}/api/app-identity`, { timeout: 1000 }, (res) => {
        let body = '';
        res.on('data', (c) => {
          body += c;
        });
        res.on('end', () => {
          try {
            const data = JSON.parse(body);
            resolve(Boolean(data && data.ok && data.app === 'mehregan-erp-suite'));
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
    // ignore malformed json
  }
  return null;
}

async function ensureServerRunning() {
  const recordedUrl = readRuntimePortUrl();
  if (recordedUrl && (await checkIdentity(recordedUrl))) {
    return recordedUrl;
  }

  // Fallback check on Mehregan's dedicated port in case file wasn't synced
  const prefUrl = `http://127.0.0.1:${PREFERRED_PORT}`;
  if (await checkIdentity(prefUrl)) {
    return prefUrl;
  }

  // Clean stale runtime-port.json if process died
  try {
    if (fs.existsSync(RUNTIME_PORT_FILE)) {
      fs.unlinkSync(RUNTIME_PORT_FILE);
    }
  } catch {
    // ignore
  }

  const tsxCli = path.join(APP_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const args = fs.existsSync(tsxCli)
    ? [tsxCli, path.join(APP_ROOT, 'server.ts')]
    : ['--import', 'tsx', path.join(APP_ROOT, 'server.ts')];

  const hasDist = fs.existsSync(path.join(APP_ROOT, 'dist', 'index.html'));
  const logOut = fs.openSync(SERVER_LOG_FILE, 'a');

  const child = spawn(process.execPath, args, {
    cwd: APP_ROOT,
    detached: true,
    windowsHide: true,
    stdio: ['ignore', logOut, logOut],
    env: {
      ...process.env,
      NODE_ENV: hasDist ? 'production' : 'development',
      MEHREGAN_STANDALONE: '1',
      MEHREGAN_AUTO_PORT: '1',
      MEHREGAN_PORT_PREF: String(PREFERRED_PORT),
    },
  });
  child.unref();

  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const candidate = readRuntimePortUrl();
    if (candidate && (await checkIdentity(candidate))) {
      return candidate;
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  throw new Error('مهلت راه‌اندازی سرور داخلی مهرگان به پایان رسید. فایل .mehregan-data/server.log را بررسی کنید.');
}

function findExecutable(candidates) {
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function findBrowserCommand() {
  const pf = process.env['ProgramFiles'] || 'C:\\Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const localAppData = process.env['LOCALAPPDATA'] || '';

  const edge = findExecutable([
    path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    localAppData ? path.join(localAppData, 'Microsoft', 'Edge', 'Application', 'msedge.exe') : '',
  ]);
  if (edge) return edge;

  const chrome = findExecutable([
    path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    localAppData ? path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe') : '',
  ]);
  if (chrome) return chrome;

  for (const name of ['msedge', 'chrome']) {
    try {
      const out = execFileSync('where', [name], { encoding: 'utf8', windowsHide: true }).trim();
      const firstLine = out.split(/\r?\n/)[0];
      if (firstLine && fs.existsSync(firstLine)) {
        return firstLine;
      }
    } catch {
      // not on PATH
    }
  }
  return null;
}

function openStandaloneWindow(url) {
  // 1. Prefer Electron if installed locally (completely isolated profile & icon)
  const localElectronExe = findExecutable([
    path.join(APP_ROOT, 'node_modules', 'electron', 'dist', 'electron.exe'),
    path.join(APP_ROOT, 'node_modules', '.bin', 'electron.cmd'),
    path.join(APP_ROOT, 'node_modules', '.bin', 'electron'),
  ]);

  if (localElectronExe) {
    const child = spawn(localElectronExe, [path.join(APP_ROOT, 'electron-main.cjs')], {
      cwd: APP_ROOT,
      detached: true,
      windowsHide: false,
      stdio: 'ignore',
      env: {
        ...process.env,
        MEHREGAN_SERVER_URL: url,
      },
    });
    child.unref();
    return;
  }

  // 2. Microsoft Edge / Google Chrome isolated App Mode window (with dedicated profile dir)
  const browserExe = findBrowserCommand();
  if (browserExe) {
    const child = spawn(
      browserExe,
      [
        `--app=${url}`,
        `--user-data-dir=${BROWSER_PROFILE_DIR}`,
        '--class=MehreganERPApp',
        '--no-first-run',
        '--new-window',
      ],
      {
        cwd: APP_ROOT,
        detached: true,
        windowsHide: false,
        stdio: 'ignore',
      }
    );
    child.unref();
    return;
  }

  // 3. Fallback: open default OS browser
  if (process.platform === 'win32') {
    const child = spawn('cmd.exe', ['/c', 'start', '', url], {
      detached: true,
      windowsHide: true,
      stdio: 'ignore',
    });
    child.unref();
  } else {
    const child = spawn('xdg-open', [url], {
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
  }
}

(async () => {
  try {
    const url = await ensureServerRunning();
    openStandaloneWindow(url);
    process.exit(0);
  } catch (err) {
    fs.appendFileSync(
      SERVER_LOG_FILE,
      `[${new Date().toISOString()}] Launcher error: ${err instanceof Error ? err.stack : String(err)}\n`
    );
    process.exit(1);
  }
})();
