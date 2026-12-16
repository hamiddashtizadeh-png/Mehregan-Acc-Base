@echo off
title Mehregan ERP - Starting Application...
set "APP_ROOT=%~dp0"
if "%APP_ROOT:~-1%"=="\" set "APP_ROOT=%APP_ROOT:~0,-1%"
cd /d "%APP_ROOT%"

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
    echo [ERROR] Node.js was not found on this computer.
    echo Please install Node.js LTS once from https://nodejs.org and then run SETUP_MEHREGAN.bat.
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('Node.js LTS was not found on this PC. Please install Node.js LTS and try again.', 'Mehregan ERP', 'OK', 'Error')" >nul 2>&1
    pause
    exit /b 1
)

rem 2. Ensure first-time setup and production UI build exist
if not exist "%APP_ROOT%\node_modules\tsx\dist\cli.mjs" (
    echo [INFO] First-time setup is required. Launching SETUP_MEHREGAN.bat...
    call "%APP_ROOT%\SETUP_MEHREGAN.bat"
    exit /b %errorlevel%
)
if not exist "%APP_ROOT%\dist\index.html" (
    echo [INFO] UI production build not found. Launching SETUP_MEHREGAN.bat...
    call "%APP_ROOT%\SETUP_MEHREGAN.bat"
    exit /b %errorlevel%
)

rem 3. Launch Mehregan directly with clear status and pause-on-error (never flashes away silently)
echo [Mehregan ERP] Starting desktop application...
"%NODE_BIN%" "%APP_ROOT%\launcher\win-launcher.cjs" --console
set "LAUNCH_EXIT=%errorlevel%"

if %LAUNCH_EXIT% neq 0 (
    echo.
    echo ==============================================================================
    echo   [ERROR] Mehregan failed to launch ^(exit code: %LAUNCH_EXIT%^).
    echo ==============================================================================
    if exist "%APP_ROOT%\.mehregan-data\launcher.log" (
        echo --- Last launcher.log lines ---
        powershell -NoProfile -Command "Get-Content -LiteralPath '%APP_ROOT%\.mehregan-data\launcher.log' -Tail 10" 2>nul
    )
    if exist "%APP_ROOT%\.mehregan-data\server.log" (
        echo --- Last server.log lines ---
        powershell -NoProfile -Command "Get-Content -LiteralPath '%APP_ROOT%\.mehregan-data\server.log' -Tail 10" 2>nul
    )
    echo.
    pause
    exit /b %LAUNCH_EXIT%
)

timeout /t 1 >nul
exit /b 0
