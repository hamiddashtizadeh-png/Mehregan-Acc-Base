@echo off
chcp 65001 >nul 2>&1
title Mehregan ERP - راه‌اندازی سریع و ایزوله سامانه مهرگان
color 0B

cd /d "%~dp0"
set "APP_ROOT=%~dp0"
if "%APP_ROOT:~-1%"=="\" set "APP_ROOT=%APP_ROOT:~0,-1%"

rem Auto-create desktop shortcut once if it does not exist yet
set "ICON_FILE=%APP_ROOT%\public\mehregan.ico"
if not exist "%ICON_FILE%" set "ICON_FILE=%APP_ROOT%\mehregan.ico"

powershell -NoProfile -ExecutionPolicy Bypass -Command "$DesktopPath = [Environment]::GetFolderPath('Desktop'); $Lnk = \"$DesktopPath\سامانه حسابداری مهرگان.lnk\"; if (-not (Test-Path $Lnk)) { $Wsh = New-Object -ComObject WScript.Shell; $S = $Wsh.CreateShortcut($Lnk); $S.TargetPath = 'wscript.exe'; $S.Arguments = \"`\"%APP_ROOT%\اجرای_بدون_کنسول_مهرگان.vbs`\"\"; $S.WorkingDirectory = '%APP_ROOT%'; if (Test-Path '%ICON_FILE%') { $S.IconLocation = '%ICON_FILE%,0' }; $S.Description = 'سامانه حسابداری مهرگان'; $S.Save(); }" >nul 2>&1

rem Launch immediately with zero prompts and zero port/Vite conflicts
wscript.exe "%APP_ROOT%\اجرای_بدون_کنسول_مهرگان.vbs"
exit /b 0
