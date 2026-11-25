@echo off
chcp 65001 >nul 2>&1
title Mehregan ERP - پنجره مستقل ویندوز (ایزوله)
cd /d "%~dp0"
wscript.exe "%~dp0اجرای_بدون_کنسول_مهرگان.vbs"
exit /b 0
