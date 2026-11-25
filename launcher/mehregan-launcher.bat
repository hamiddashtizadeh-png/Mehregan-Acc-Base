@echo off
chcp 65001 >nul 2>&1
title Mehregan ERP Launcher

set "APP_ROOT=%~dp0"
if exist "%APP_ROOT%package.json" goto SET_ROOT
if exist "%APP_ROOT%..\package.json" (
    pushd "%APP_ROOT%.."
    set "APP_ROOT=%CD%\"
    popd
)

:SET_ROOT
cd /d "%APP_ROOT%"
if exist "%APP_ROOT%اجرای_بدون_کنسول_مهرگان.vbs" (
    wscript.exe "%APP_ROOT%اجرای_بدون_کنسول_مهرگان.vbs"
    exit /b 0
)

call "%APP_ROOT%launcher\win-start.bat"
exit /b %errorlevel%
