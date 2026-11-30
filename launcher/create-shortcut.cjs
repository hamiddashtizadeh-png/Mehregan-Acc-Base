/**
 * Mehregan ERP - Safe UTF-8 Windows Desktop Shortcut Creator
 * Creates "سامانه حسابداری مهرگان.lnk" on the user's Desktop pointing directly to
 * Windows PowerShell (no VBS/WSH dependency), with native .ico icon and zero black-window flash.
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

const targetPath = usePsLauncher ? psExePath : 'wscript.exe';
const shortcutArgs = usePsLauncher
  ? `-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${PS_LAUNCHER}"`
  : `"${VBS_LAUNCHER}"`;

const psScript = `
$ErrorActionPreference = 'Stop'
$WshShell = New-Object -ComObject WScript.Shell
$DesktopPath = [Environment]::GetFolderPath('Desktop')
if (-not $DesktopPath -or -not (Test-Path $DesktopPath)) {
  $DesktopPath = Join-Path $env:USERPROFILE 'Desktop'
}
$ShortcutPath = Join-Path $DesktopPath 'سامانه حسابداری مهرگان.lnk'
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = '${escPs(targetPath)}'
$Shortcut.Arguments = '${escPs(shortcutArgs)}'
$Shortcut.WorkingDirectory = '${escPs(APP_ROOT)}'
${ICON_PATH ? `$Shortcut.IconLocation = '${escPs(ICON_PATH)},0'` : ''}
$Shortcut.WindowStyle = 7
$Shortcut.Description = 'سامانه حسابداری و مدیریت سازمانی مهرگان'
$Shortcut.Save()
Write-Output $ShortcutPath
`.trim();

const encoded = Buffer.from(psScript, 'utf16le').toString('base64');

try {
  const out = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
    { encoding: 'utf8', windowsHide: true }
  ).trim();
  console.log('Desktop shortcut created:', out);
} catch (err) {
  console.error('Failed to create Desktop shortcut:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
