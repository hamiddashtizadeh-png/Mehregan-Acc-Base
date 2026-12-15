export const BUILD_APP_EXE_BAT_LINES = [
  '@echo off',
  'setlocal EnableExtensions',
  'cd /d "%~dp0"',
  'title Mehregan ERP - Windows Portable EXE Builder',
  '',
  'echo ================================================================',
  'echo   Mehregan ERP - Single-File Windows Portable EXE Builder',
  'echo ================================================================',
  'echo.',
  '',
  'where node >nul 2>&1',
  'if errorlevel 1 (',
  '  echo [ERROR] Node.js is not installed or not in PATH.',
  '  echo Please install Node.js LTS from https://nodejs.org and try again.',
  '  echo.',
  '  pause',
  '  exit /b 1',
  ')',
  '',
  'where npm >nul 2>&1',
  'if errorlevel 1 (',
  '  echo [ERROR] npm is not installed or not in PATH.',
  '  echo Please reinstall Node.js from https://nodejs.org and try again.',
  '  echo.',
  '  pause',
  '  exit /b 1',
  ')',
  '',
  'for /f "delims=" %%v in (\'node -v\') do echo [OK] Node.js: %%v',
  'for /f "delims=" %%v in (\'call npm -v\') do echo [OK] npm: %%v',
  'echo.',
  '',
  'set CSC_IDENTITY_AUTO_DISCOVERY=false',
  'echo [1/4] CSC_IDENTITY_AUTO_DISCOVERY=false',
  '',
  'echo [2/4] Installing project dependencies (--legacy-peer-deps)...',
  'call npm install --legacy-peer-deps',
  'if errorlevel 1 (',
  '  echo.',
  '  echo [ERROR] npm install --legacy-peer-deps failed.',
  '  pause',
  '  exit /b 1',
  ')',
  '',
  'echo [3/4] Installing Electron & electron-builder (--legacy-peer-deps)...',
  'call npm install -D --legacy-peer-deps electron electron-builder',
  'if errorlevel 1 (',
  '  echo.',
  '  echo [ERROR] Installing electron / electron-builder failed.',
  '  pause',
  '  exit /b 1',
  ')',
  '',
  'echo [4/4] Building Portable EXE (dist + release)...',
  'call npm run electron:build',
  'if errorlevel 1 (',
  '  echo.',
  '  echo [ERROR] npm run electron:build failed.',
  '  pause',
  '  exit /b 1',
  ')',
  '',
  'echo.',
  'echo ================================================================',
  'echo   [SUCCESS] Portable .exe built inside the "release" folder!',
  'echo ================================================================',
  'if exist "%~dp0release" (',
  '  explorer "%~dp0release"',
  ')',
  'echo.',
  'pause',
  'endlocal',
];

export function getBuildAppExeBatContentCRLF(): string {
  return BUILD_APP_EXE_BAT_LINES.join('\r\n') + '\r\n';
}

export function downloadBuildAppExeBat(): void {
  const crlfContent = getBuildAppExeBatContentCRLF();
  const bytes = new TextEncoder().encode(crlfContent);
  const blob = new Blob([bytes], { type: 'application/x-msdos-program;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Build-App-EXE.bat';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
