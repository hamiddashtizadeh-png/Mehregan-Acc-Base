/**
 * Mehregan ERP - Bulletproof UTF-8 Windows Desktop & Start Menu Shortcut Creator
 * Handles local Desktop, OneDrive Desktop, User Shell Folders Registry, Start Menu,
 * and respects active installMode (WINDOWS_DESKTOP / WEB_BROWSER / PORTABLE_EXE).
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const APP_ROOT = path.resolve(__dirname, '..');
const PS_LAUNCHER = path.join(APP_ROOT, 'launcher', 'launch-mehregan.ps1');
const VBS_LAUNCHER = path.join(APP_ROOT, 'launcher', 'silent-launch.vbs');
const ICON_CANDIDATES = [
  path.join(APP_ROOT, 'public', 'mehregan.ico'),
  path.join(APP_ROOT, 'mehregan.ico'),
  path.join(APP_ROOT, 'dist', 'mehregan.ico'),
];
const ICON_PATH = ICON_CANDIDATES.find((p) => fs.existsSync(p)) || '';

const usePsLauncher = fs.existsSync(PS_LAUNCHER);
if (!usePsLauncher && !fs.existsSync(VBS_LAUNCHER)) {
  console.error('Launcher file not found:', PS_LAUNCHER);
  process.exit(1);
}

const escPs = (str) => String(str).replace(/'/g, "''");
const winDir = process.env.WINDIR || 'C:\\Windows';
const psExePath = path.join(winDir, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

let modeSuffix = '';
let installMode = 'WINDOWS_DESKTOP';
let portableExePath = '';

try {
  const profilePath = path.join(APP_ROOT, '.mehregan-data', 'launcher-profile.json');
  if (fs.existsSync(profilePath)) {
    const prof = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
    if (prof && prof.installMode) installMode = prof.installMode;
    if (installMode === 'WEB_BROWSER') modeSuffix = ' (نسخه وب)';
    else if (installMode === 'PORTABLE_EXE') modeSuffix = ' (نسخه Portable)';
    else if (installMode === 'WINDOWS_DESKTOP') modeSuffix = ' (نسخه ویندوزی)';

    if (installMode === 'PORTABLE_EXE') {
      if (prof.portableExePath && fs.existsSync(prof.portableExePath)) {
        portableExePath = prof.portableExePath;
      } else {
        const relDir = path.join(APP_ROOT, 'release');
        if (fs.existsSync(relDir)) {
          const exes = fs
            .readdirSync(relDir)
            .filter((f) => f.toLowerCase().endsWith('.exe'))
            .map((f) => path.join(relDir, f));
          if (exes.length > 0) portableExePath = exes[0];
        }
      }
    }
  }
} catch {
  // ignore profile read error
}

const useDirectPortableExe = Boolean(installMode === 'PORTABLE_EXE' && portableExePath && fs.existsSync(portableExePath));

const targetPath = useDirectPortableExe
  ? portableExePath
  : usePsLauncher
    ? psExePath
    : 'wscript.exe';

const shortcutArgs = useDirectPortableExe
  ? ''
  : usePsLauncher
    ? `-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${PS_LAUNCHER}"`
    : `"${VBS_LAUNCHER}"`;

const workingDir = useDirectPortableExe ? path.dirname(portableExePath) : APP_ROOT;
const windowStyle = useDirectPortableExe ? 1 : 7;

const psScript = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$WshShell = New-Object -ComObject WScript.Shell

$candidates = New-Object System.Collections.Generic.List[string]
foreach ($p in @(
  ([Environment]::GetFolderPath('Desktop')),
  ([Environment]::GetFolderPath('DesktopDirectory')),
  (Join-Path $env:USERPROFILE 'Desktop')
)) {
  if ($p) { $candidates.Add($p) }
}

if ($env:OneDrive) { $candidates.Add((Join-Path $env:OneDrive 'Desktop')) }
if ($env:OneDriveConsumer) { $candidates.Add((Join-Path $env:OneDriveConsumer 'Desktop')) }
if ($env:OneDriveCommercial) { $candidates.Add((Join-Path $env:OneDriveCommercial 'Desktop')) }

try {
  $regDesktop = (Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders' -Name 'Desktop' -ErrorAction SilentlyContinue).Desktop
  if ($regDesktop) {
    $expanded = [Environment]::ExpandEnvironmentVariables($regDesktop)
    $candidates.Add($expanded)
  }
} catch {}

try {
  $wshDesktop = $WshShell.SpecialFolders.Item('Desktop')
  if ($wshDesktop) { $candidates.Add($wshDesktop) }
} catch {}

$uniqueDirs = New-Object System.Collections.Generic.HashSet[string]([StringComparer]::OrdinalIgnoreCase)
foreach ($dir in $candidates) {
  if ($dir -and (Test-Path -LiteralPath $dir)) {
    try {
      $resolved = (Resolve-Path -LiteralPath $dir).Path
      [void]$uniqueDirs.Add($resolved)
    } catch {}
  }
}

$startMenu = [Environment]::GetFolderPath('Programs')
if ($startMenu -and (Test-Path -LiteralPath $startMenu)) {
  try {
    $resolvedSm = (Resolve-Path -LiteralPath $startMenu).Path
    [void]$uniqueDirs.Add($resolvedSm)
  } catch {}
}

$created = New-Object System.Collections.Generic.List[string]
foreach ($targetDir in $uniqueDirs) {
  $lnkPath = Join-Path $targetDir 'سامانه حسابداری مهرگان.lnk'
  try {
    $Shortcut = $WshShell.CreateShortcut($lnkPath)
    $Shortcut.TargetPath = '${escPs(targetPath)}'
    $Shortcut.Arguments = '${escPs(shortcutArgs)}'
    $Shortcut.WorkingDirectory = '${escPs(workingDir)}'
    ${ICON_PATH ? `$Shortcut.IconLocation = '${escPs(ICON_PATH)},0'` : ''}
    $Shortcut.WindowStyle = ${windowStyle}
    $Shortcut.Description = 'سامانه حسابداری و مدیریت سازمانی مهرگان${escPs(modeSuffix)}'
    $Shortcut.Save()
    if (Test-Path -LiteralPath $lnkPath) {
      $created.Add($lnkPath)
      continue
    }
  } catch {}

  try {
    $fallbackLnk = Join-Path $targetDir 'Mehregan-ERP.lnk'
    $Shortcut2 = $WshShell.CreateShortcut($fallbackLnk)
    $Shortcut2.TargetPath = '${escPs(targetPath)}'
    $Shortcut2.Arguments = '${escPs(shortcutArgs)}'
    $Shortcut2.WorkingDirectory = '${escPs(workingDir)}'
    ${ICON_PATH ? `$Shortcut2.IconLocation = '${escPs(ICON_PATH)},0'` : ''}
    $Shortcut2.WindowStyle = ${windowStyle}
    $Shortcut2.Description = 'Mehregan ERP${escPs(modeSuffix)}'
    $Shortcut2.Save()
    if (Test-Path -LiteralPath $fallbackLnk) {
      $created.Add($fallbackLnk)
    }
  } catch {}
}

if ($created.Count -eq 0) {
  throw 'هیچ مسیر دسکتاپ معتبری برای ساخت میانبر یافت نشد.'
}
Write-Output ($created -join '|')
`.trim();

const encoded = Buffer.from(psScript, 'utf16le').toString('base64');

try {
  const out = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
    { encoding: 'utf8', windowsHide: true }
  ).trim();
  console.log('Desktop shortcut(s) created:', out);
} catch (err) {
  console.error('Failed to create Desktop shortcut:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
