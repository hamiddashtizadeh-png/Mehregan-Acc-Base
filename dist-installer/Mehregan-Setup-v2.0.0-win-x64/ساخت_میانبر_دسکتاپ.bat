@echo off
chcp 65001 >nul 2>&1
title Mehregan ERP - ایجاد میانبر روی دسکتاپ ویندوز
color 0A

cd /d "%~dp0"

echo ==============================================================================
echo    ایجاد آیکون میانبر (Shortcut) سامانه مهرگان روی دسکتاپ ویندوز
echo ==============================================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "$WshShell = New-Object -ComObject WScript.Shell; $DesktopPath = [Environment]::GetFolderPath('Desktop'); $Shortcut = $WshShell.CreateShortcut(\"$DesktopPath\سامانه حسابداری مهرگان.lnk\"); $Shortcut.TargetPath = \"wscript.exe\"; $Shortcut.Arguments = \"`\"%~dp0اجرای_بدون_کنسول_مهرگان.vbs`\"\"; $Shortcut.WorkingDirectory = \"%~dp0\"; $Shortcut.WindowStyle = 1; $Shortcut.Description = 'راه‌اندازی سامانه جامع حسابداری و مدیریت کسب‌وکار مهرگان'; $Shortcut.Save();"

if %errorlevel% equ 0 (
    echo [موفقیت] آیکون «سامانه حسابداری مهرگان» با موفقیت روی دسکتاپ شما ساخته شد!
    echo اکنون بدون باز شدن پنجره سیاه کنسول، مستقیماً از روی دسکتاپ پنجره مستقل برنامه باز خواهد شد.
) else (
    echo [خطا] امکان ساخت میانبر روی دسکتاپ وجود نداشت.
)

echo.
pause
