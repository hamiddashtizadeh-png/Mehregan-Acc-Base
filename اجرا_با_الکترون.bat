@echo off
chcp 65001 >nul 2>&1
title Mehregan ERP - اجرای بومی با Electron (ایزوله)
color 0B

cd /d "%~dp0"

where node >nul 2>&1
if %errorlevel% neq 0 (
    if exist "C:\Program Files\nodejs\node.exe" set "PATH=%PATH%;C:\Program Files\nodejs"
    if exist "%LOCALAPPDATA%\Programs\node\node.exe" set "PATH=%PATH%;%LOCALAPPDATA%\Programs\node"
    if exist "%~dp0runtime\node.exe" set "PATH=%~dp0runtime;%PATH%"
)

if not exist "%~dp0node_modules\tsx\" (
    echo [1/2] در حال نصب بسته‌های اولیه...
    call npm install
)

set "MEHREGAN_STANDALONE=1"
set "MEHREGAN_AUTO_PORT=1"
set "MEHREGAN_PORT_PREF=47831"
if exist "%~dp0dist\index.html" set "NODE_ENV=production"

echo [2/2] در حال اجرای پنجره مستقل دسکتاپ مهرگان...
if exist "%~dp0node_modules\electron\dist\electron.exe" (
    start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0electron-main.cjs"
) else (
    node "%~dp0launcher\win-launcher.cjs"
)
exit /b 0
