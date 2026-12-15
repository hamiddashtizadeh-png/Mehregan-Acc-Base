/**
 * Mehregan ERP - Isolated Zero-Conflict Windows & Desktop Launcher
 * Executes Electron desktop shell first (browser-independent), with automatic
 * isolated Edge/Chrome App-mode fallback and clear diagnostics on any failure.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { pathToFileURL } = require('url');
const { spawn, execFileSync } = require('child_process');

const APP_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(APP_ROOT, '.mehregan-data');
const RUNTIME_PORT_FILE = path.join(DATA_DIR, 'runtime-port.json');
const SERVER_LOG_FILE = path.join(DATA_DIR, 'server.log');
const LAUNCHER_LOG_FILE = path.join(DATA_DIR, 'launcher.log');
const ELECTRON_LOG_FILE = path.join(DATA_DIR, 'electron.log');
const BROWSER_PROFILE_DIR = path.join(DATA_DIR, 'browser-profile');
const PREFERRED_PORT = Number(process.env.MEHREGAN_PORT_PREF || 47831);
const IS_CONSOLE = process.argv.includes('--console');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(BROWSER_PROFILE_DIR)) {
  fs.mkdirSync(BROWSER_PROFILE_DIR, { recursive: true });
}

function logInfo(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  try {
    fs.appendFileSync(LAUNCHER_LOG_FILE, `${line}\n`, 'utf8');
  } catch {
    // ignore log write issues
  }
  if (IS_CONSOLE) {
    console.log(msg);
  }
}

function readLogTail(filePath, maxLines = 12) {
  try {
    if (!fs.existsSync(filePath)) return '';
    const lines = fs.readFileSync(filePath, 'utf8').trim().split(/\r?\n/);
    return lines.slice(-maxLines).join('\n');
  } catch {
    return '';
  }
}

function findExecutable(candidates) {
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function showWindowsError(messageFa) {
  if (process.platform !== 'win32') return;
  try {
    const safe = String(messageFa).slice(0, 1200).replace(/'/g, "''");
    const ps = `Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('${safe}', 'سامانه حسابداری مهرگان', 'OK', 'Error')`;
    const encoded = Buffer.from(ps, 'utf16le').toString('base64');
    execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
      windowsHide: true,
    });
  } catch {
    // ignore UI dialog failure
  }
}

function checkIdentity(baseUrl) {
  return new Promise((resolve) => {
    try {
      const req = http.get(`${baseUrl}/api/app-identity`, { timeout: 600 }, (res) => {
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

function buildServerSpawnArgs() {
  const serverEntry = path.join(APP_ROOT, 'server.ts');
  const tsxLoader = path.join(APP_ROOT, 'node_modules', 'tsx', 'dist', 'loader.mjs');
  const tsxCli = path.join(APP_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const major = Number((process.versions.node || '20').split('.')[0]);

  if (major >= 20 && fs.existsSync(tsxLoader)) {
    return ['--import', pathToFileURL(tsxLoader).href, serverEntry];
  }
  if (fs.existsSync(tsxCli)) {
    return [tsxCli, serverEntry];
  }
  return null;
}

function repairLegacyDesktopShortcutIfPresent() {
  if (process.platform !== 'win32') return;
  try {
    const psCheckAndFix = `
$WshShell = New-Object -ComObject WScript.Shell
$DesktopPath = [Environment]::GetFolderPath('Desktop')
if (-not $DesktopPath -or -not (Test-Path $DesktopPath)) {
  $DesktopPath = Join-Path $env:USERPROFILE 'Desktop'
}
$ShortcutPath = Join-Path $DesktopPath 'سامانه حسابداری مهرگان.lnk'
if (Test-Path $ShortcutPath) {
  $Shortcut = $WshShell.CreateShortcut($ShortcutPath)
  if ($Shortcut.TargetPath -like '*wscript.exe*') {
    Write-Output 'LEGACY_VBS'
  }
}
`.trim();
    const encoded = Buffer.from(psCheckAndFix, 'utf16le').toString('base64');
    const out = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { encoding: 'utf8', windowsHide: true, timeout: 3000 }
    ).trim();

    if (out === 'LEGACY_VBS') {
      const createShortcut = path.join(__dirname, 'create-shortcut.cjs');
      if (fs.existsSync(createShortcut)) {
        execFileSync(process.execPath, [createShortcut], { windowsHide: true, timeout: 5000 });
        logInfo('Desktop shortcut automatically upgraded from VBS to direct PowerShell launcher.');
      }
    }
  } catch {
    // non-fatal shortcut upgrade check
  }
}

async function ensureServerRunning() {
  const recordedUrl = readRuntimePortUrl();
  if (recordedUrl && (await checkIdentity(recordedUrl))) {
    logInfo(`Reusing running Mehregan server at ${recordedUrl}`);
    return recordedUrl;
  }

  const prefUrl = `http://127.0.0.1:${PREFERRED_PORT}`;
  if (await checkIdentity(prefUrl)) {
    logInfo(`Reusing running Mehregan server at ${prefUrl}`);
    return prefUrl;
  }

  try {
    if (fs.existsSync(RUNTIME_PORT_FILE)) {
      fs.unlinkSync(RUNTIME_PORT_FILE);
    }
  } catch {
    // ignore
  }

  const spawnArgs = buildServerSpawnArgs();
  if (!spawnArgs) {
    throw new Error('بسته‌های برنامه (tsx) یافت نشدند. لطفاً فایل SETUP_MEHREGAN.bat را اجرا کنید.');
  }

  const hasDist = fs.existsSync(path.join(APP_ROOT, 'dist', 'index.html'));
  const logOut = fs.openSync(SERVER_LOG_FILE, 'a');

  logInfo(`Starting backend server (${hasDist ? 'production' : 'development'} mode)...`);

  let childExitedCode = null;
  let childSpawnError = null;
  const serverEnv = {
    ...process.env,
    NODE_ENV: hasDist ? 'production' : 'development',
    MEHREGAN_STANDALONE: '1',
    MEHREGAN_AUTO_PORT: '1',
    MEHREGAN_PORT_PREF: String(PREFERRED_PORT),
  };
  delete serverEnv.ELECTRON_RUN_AS_NODE;

  const child = spawn(process.execPath, spawnArgs, {
    cwd: APP_ROOT,
    detached: true,
    windowsHide: true,
    stdio: ['ignore', logOut, logOut],
    env: serverEnv,
  });
  child.on('error', (err) => {
    childSpawnError = err;
  });
  child.on('exit', (code) => {
    childExitedCode = code;
  });
  child.unref();

  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    if (childSpawnError) {
      throw new Error(`خطا در اجرای Node.js برای سرور مهرگان: ${childSpawnError.message}`);
    }
    if (childExitedCode !== null && childExitedCode !== 0) {
      const tail = readLogTail(SERVER_LOG_FILE, 24);
      throw new Error(
        `سرور داخلی مهرگان هنگام شروع بسته شد (کد ${childExitedCode}).` +
          (tail ? `\n\nجزئیات:\n${tail}` : '')
      );
    }
    const candidate = readRuntimePortUrl();
    if (candidate && (await checkIdentity(candidate))) {
      logInfo(`Mehregan server ready at ${candidate}`);
      return candidate;
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  const tail = readLogTail(SERVER_LOG_FILE, 24);
  throw new Error(
    'مهلت راه‌اندازی سرور داخلی مهرگان به پایان رسید. فایل .mehregan-data/server.log را بررسی کنید.' +
      (tail ? `\n\nآخرین گزارش سرور:\n${tail}` : '')
  );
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
  const browserExe = findBrowserCommand();
  if (browserExe) {
    logInfo(`Opening isolated App Window via ${path.basename(browserExe)} at ${url}`);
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

  logInfo(`No Edge/Chrome binary detected; opening default shell handler for ${url}`);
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

async function tryLaunchElectron() {
  const electronCandidates =
    process.platform === 'win32'
      ? [path.join(APP_ROOT, 'node_modules', 'electron', 'dist', 'electron.exe')]
      : [
          path.join(APP_ROOT, 'node_modules', 'electron', 'dist', 'electron.exe'),
          path.join(APP_ROOT, 'node_modules', '.bin', 'electron'),
        ];
  const localElectronExe = findExecutable(electronCandidates);
  const electronMain = path.join(APP_ROOT, 'electron-main.cjs');
  if (!localElectronExe || !fs.existsSync(electronMain)) {
    logInfo('Electron desktop binary not found; using isolated App-Window mode.');
    return false;
  }

  logInfo('Launching standalone Electron desktop window...');
  const errOut = fs.openSync(ELECTRON_LOG_FILE, 'a');
  const electronEnv = {
    ...process.env,
    MEHREGAN_NODE_EXE: process.execPath,
    MEHREGAN_PORT_PREF: String(PREFERRED_PORT),
  };
  delete electronEnv.ELECTRON_RUN_AS_NODE;

  return new Promise((resolve) => {
    let settled = false;
    const child = spawn(localElectronExe, [electronMain], {
      cwd: APP_ROOT,
      detached: true,
      windowsHide: false,
      stdio: ['ignore', errOut, errOut],
      env: electronEnv,
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      logInfo(`Electron spawn error: ${err.message}. Falling back to App-Window mode.`);
      resolve(false);
    });

    child.on('exit', (code) => {
      if (settled) return;
      settled = true;
      if (code === 0) {
        logInfo('Electron forwarded activation to running instance.');
        resolve(true);
      } else {
        logInfo(`Electron exited early with code ${code}. Falling back to App-Window mode.`);
        resolve(false);
      }
    });

    setTimeout(() => {
      if (settled) return;
      settled = true;
      child.unref();
      logInfo('Electron desktop window launched cleanly.');
      resolve(true);
    }, 1500);
  });
}

(async () => {
  try {
    logInfo('=== Mehregan ERP Launcher Invoked ===');
    repairLegacyDesktopShortcutIfPresent();

    const launchedElectron = await tryLaunchElectron();
    if (launchedElectron) {
      process.exit(0);
    }

    const url = await ensureServerRunning();
    openStandaloneWindow(url);
    process.exit(0);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logInfo(`Launcher fatal error: ${err instanceof Error ? err.stack : msg}`);
    if (IS_CONSOLE) {
      console.error('\n[ERROR]', msg);
    } else {
      showWindowsError(msg);
    }
    process.exit(1);
  }
})();
