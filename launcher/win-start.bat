@echo off
chcp 65001 >nul 2>&1
set "APP_ROOT=%~dp0.."
for %%I in ("%APP_ROOT%") do set "APP_ROOT=%%~fI"
cd /d "%APP_ROOT%"

set "NODE_BIN="
where node >nul 2>&1
if %errorlevel% equ 0 set "NODE_BIN=node"
if "%NODE_BIN%"=="" if exist "%APP_ROOT%\runtime\node.exe" set "NODE_BIN=%APP_ROOT%\runtime\node.exe"
if "%NODE_BIN%"=="" if exist "C:\Program Files\nodejs\node.exe" set "NODE_BIN=C:\Program Files\nodejs\node.exe"
if "%NODE_BIN%"=="" if exist "%LOCALAPPDATA%\Programs\node\node.exe" set "NODE_BIN=%LOCALAPPDATA%\Programs\node\node.exe"

if "%NODE_BIN%"=="" (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('نرم‌افزار Node.js روی سیستم یافت نشد. لطفاً یک‌بار Node.js LTS را نصب کنید.', 'سامانه حسابداری مهرگان', 'OK', 'Error')"
    explorer "https://nodejs.org"
    exit /b 1
)

if not exist "%APP_ROOT%\node_modules\tsx\" (
    echo ==============================================================================
    echo    نصب یک‌باره پیش‌نیازهای سامانه مهرگان... لطفاً چند لحظه صبر کنید
    echo ==============================================================================
    call npm install
    if %errorlevel% neq 0 (
        powershell -NoProfile -ExecutionPolicy Bypass -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('نصب پیش‌نیازهای اولیه با خطا مواجه شد. اتصال اینترنت را بررسی کنید.', 'سامانه حسابداری مهرگان', 'OK', 'Error')"
        exit /b 1
    )
)

"%NODE_BIN%" "%APP_ROOT%\launcher\win-launcher.cjs"
exit /b %errorlevel%
