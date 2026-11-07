@echo off
chcp 65001 >nul 2>&1
title Mehregan ERP - اجرای بومی با Electron
color 0B

cd /d "%~dp0"

echo ==============================================================================
echo    سامانه مهرگان — راه‌اندازی در قالب اپلیکیشن ویندوز با Electron
echo ==============================================================================
echo.

rem 1. Check Node.js
where node >nul 2>&1
if %errorlevel% equ 0 goto NODE_READY

if exist "C:\Program Files\nodejs\node.exe" (
    set "PATH=%PATH%;C:\Program Files\nodejs"
    goto NODE_READY
)
if exist "%LOCALAPPDATA%\Programs\node\node.exe" (
    set "PATH=%PATH%;%LOCALAPPDATA%\Programs\node"
    goto NODE_READY
)

echo [خطا] نرم‌افزار Node.js روی سیستم شما یافت نشد.
pause
exit /b 1

:NODE_READY
rem 2. Check and install dependencies if missing
if not exist "%~dp0node_modules\" (
    echo [1/3] در حال نصب بسته‌های اولیه...
    call npm install
)

rem 3. Start local server in the background
echo [2/3] در حال راه‌اندازی سرور پردازش حسابداری در پس‌زمینه...
start /b cmd /c "npm run dev" >nul 2>&1

echo [3/3] در حال اجرای پنجره دسکتاپ Electron...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 3; npx electron electron-main.cjs"

echo.
echo برنامه خاتمه یافت.
exit /b 0
