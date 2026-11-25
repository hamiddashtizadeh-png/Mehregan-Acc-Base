@echo off
chcp 65001 >nul 2>&1
title Mehregan ERP - ساخت آیکون دسکتاپ
color 0A

cd /d "%~dp0"
set "APP_ROOT=%~dp0"
if "%APP_ROOT:~-1%"=="\" set "APP_ROOT=%APP_ROOT:~0,-1%"

set "ICON_FILE=%APP_ROOT%\public\mehregan.ico"
if not exist "%ICON_FILE%" set "ICON_FILE=%APP_ROOT%\mehregan.ico"

echo ==============================================================================
echo    ساخت آیکون تک‌کلیک سامانه حسابداری مهرگان روی دسکتاپ ویندوز
echo ==============================================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "$WshShell = New-Object -ComObject WScript.Shell; $DesktopPath = [Environment]::GetFolderPath('Desktop'); $Shortcut = $WshShell.CreateShortcut(\"$DesktopPath\سامانه حسابداری مهرگان.lnk\"); $Shortcut.TargetPath = 'wscript.exe'; $Shortcut.Arguments = \"`\"%APP_ROOT%\اجرای_بدون_کنسول_مهرگان.vbs`\"\"; $Shortcut.WorkingDirectory = '%APP_ROOT%'; if (Test-Path '%ICON_FILE%') { $Shortcut.IconLocation = '%ICON_FILE%,0' }; $Shortcut.WindowStyle = 1; $Shortcut.Description = 'اجرای مستقیم و مستقل سامانه حسابداری مهرگان (بدون تداخل پورت)'; $Shortcut.Save();"

if %errorlevel% equ 0 (
    echo [موفقیت] آیکون اختصاصی «سامانه حسابداری مهرگان» روی دسکتاپ ساخته شد!
    echo اکنون کافی است فقط روی همین یک آیکون کلیک کنید:
    echo   - بدون پنجره سیاه کنسول
    echo   - بدون سوال و تنظیمات اضافه
    echo   - کاملاً ایزوله و بدون تداخل با سایر برنامه‌های فاکتور روی سیستم
) else (
    echo [خطا] امکان ساخت آیکون روی دسکتاپ وجود نداشت.
)

echo.
pause
