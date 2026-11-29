/**
 * Mehregan ERP - Safe UTF-8 Windows Desktop Shortcut Creator
 * Creates "سامانه حسابداری مهرگان.lnk" on the user's Desktop using PowerShell EncodedCommand
 * so Persian filenames never break across Windows codepages.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const APP_ROOT = path.resolve(__dirname, '..');
const VBS_LAUNCHER = path.join(APP_ROOT, 'launcher', 'silent-launch.vbs');
const ICON_CANDIDATES = [
  path.join(APP_ROOT, 'public', 'mehregan.ico'),
  path.join(APP_ROOT, 'mehregan.ico'),
];
const ICON_PATH = ICON_CANDIDATES.find((p) => fs.existsSync(p)) || '';

if (!fs.existsSync(VBS_LAUNCHER)) {
  console.error('Launcher file not found:', VBS_LAUNCHER);
  process.exit(1);
}

const escPs = (str) => String(str).replace(/'/g, "''");

const psScript = `
$ErrorActionPreference = 'Stop'
$WshShell = New-Object -ComObject WScript.Shell
$DesktopPath = [Environment]::GetFolderPath('Desktop')
if (-not $DesktopPath -or -not (Test-Path $DesktopPath)) {
  $DesktopPath = Join-Path $env:USERPROFILE 'Desktop'
}
$ShortcutPath = Join-Path $DesktopPath 'سامانه حسابداری مهرگان.lnk'
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = 'wscript.exe'
$Shortcut.Arguments = '"${escPs(VBS_LAUNCHER)}"'
$Shortcut.WorkingDirectory = '${escPs(APP_ROOT)}'
${ICON_PATH ? `$Shortcut.IconLocation = '${escPs(ICON_PATH)},0'` : ''}
$Shortcut.WindowStyle = 1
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
