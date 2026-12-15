@echo off
title Mehregan ERP - First-Time Setup ^& Desktop Shortcut
color 0B

set "APP_ROOT=%~dp0"
if "%APP_ROOT:~-1%"=="\" set "APP_ROOT=%APP_ROOT:~0,-1%"
cd /d "%APP_ROOT%"

echo ==============================================================================
echo   Mehregan ERP Suite - One-Time Setup ^& Browser-Independent Desktop Shortcut
echo ==============================================================================
echo.

rem 1. Locate Node.js across all standard Windows install paths
set "NODE_BIN="
if exist "%APP_ROOT%\runtime\node.exe" set "NODE_BIN=%APP_ROOT%\runtime\node.exe"
if "%NODE_BIN%"=="" (
    where node >nul 2>&1
    if %errorlevel% equ 0 set "NODE_BIN=node"
)
if "%NODE_BIN%"=="" if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_BIN=C:\Program Files\nodejs\node.exe"
    set "PATH=C:\Program Files\nodejs;%PATH%"
)
if "%NODE_BIN%"=="" if exist "C:\Program Files (x86)\nodejs\node.exe" (
    set "NODE_BIN=C:\Program Files (x86)\nodejs\node.exe"
    set "PATH=C:\Program Files (x86)\nodejs;%PATH%"
)
if "%NODE_BIN%"=="" if exist "%LOCALAPPDATA%\Programs\node\node.exe" (
    set "NODE_BIN=%LOCALAPPDATA%\Programs\node\node.exe"
    set "PATH=%LOCALAPPDATA%\Programs\node;%PATH%"
)
if "%NODE_BIN%"=="" if defined NVM_SYMLINK if exist "%NVM_SYMLINK%\node.exe" (
    set "NODE_BIN=%NVM_SYMLINK%\node.exe"
    set "PATH=%NVM_SYMLINK%;%PATH%"
)
if "%NODE_BIN%"=="" if exist "%USERPROFILE%\scoop\shims\node.exe" (
    set "NODE_BIN=%USERPROFILE%\scoop\shims\node.exe"
)

if "%NODE_BIN%"=="" (
    echo [ERROR] Node.js was not found on this system.
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('Node.js LTS was not found on this PC. Please install Node.js LTS once, then run SETUP_MEHREGAN.bat again.', 'Mehregan ERP Setup', 'OK', 'Error')"
    start "" "https://nodejs.org"
    pause
    exit /b 1
)
echo [1/5] Node.js detected.

rem 2. Install base npm dependencies if needed
if not exist "%APP_ROOT%\node_modules\tsx\dist\cli.mjs" (
    echo [2/5] Installing application dependencies ^(npm install^)...
    call npm install --no-audit --no-fund
    if %errorlevel% neq 0 (
        echo [ERROR] npm install failed. Please check your internet connection.
        pause
        exit /b 1
    )
) else (
    echo [2/5] Application dependencies already installed.
)

rem 3. Install dedicated Electron desktop shell (browser-independent) if missing
if not exist "%APP_ROOT%\node_modules\electron\dist\electron.exe" (
    echo [3/5] Installing standalone Electron desktop engine ^(browser-independent^)...
    call npm install --no-save --no-audit --no-fund electron
    if not exist "%APP_ROOT%\node_modules\electron\dist\electron.exe" (
        if exist "%APP_ROOT%\node_modules\electron\install.js" (
            echo [3/5] Downloading Electron runtime binary directly...
            "%NODE_BIN%" "%APP_ROOT%\node_modules\electron\install.js"
        )
    )
    if exist "%APP_ROOT%\node_modules\electron\dist\electron.exe" (
        echo [3/5] Electron desktop engine installed successfully.
    ) else (
        echo [WARN] Could not download Electron binary right now; isolated App-Window mode will be used.
    )
) else (
    echo [3/5] Electron desktop engine already ready.
)

rem 4. Prebuild frontend bundle so every future launch starts instantaneously without Vite watcher
echo [4/5] Building production UI bundle ^(fast startup, no dev watcher^)...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Production build failed.
    pause
    exit /b 1
)

rem 5. Create Persian Desktop Shortcut (.lnk) pointing directly to PowerShell launcher
echo [5/5] Creating Desktop shortcut icon...
"%NODE_BIN%" "%APP_ROOT%\launcher\create-shortcut.cjs"
if %errorlevel% neq 0 (
    echo [WARN] Could not create Desktop shortcut automatically. You can run START_MEHREGAN.bat anytime.
)

echo.
echo ==============================================================================
echo   Setup completed! Launching Mehregan ERP...
echo ==============================================================================
"%NODE_BIN%" "%APP_ROOT%\launcher\win-launcher.cjs" --console
if %errorlevel% neq 0 (
    echo [ERROR] Launch failed. Check .mehregan-data\launcher.log and .mehregan-data\server.log.
    pause
    exit /b 1
)
timeout /t 2 >nul
exit /b 0
