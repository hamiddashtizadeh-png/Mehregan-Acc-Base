@echo off
set "APP_ROOT=%~dp0"
if "%APP_ROOT:~-1%"=="\" set "APP_ROOT=%APP_ROOT:~0,-1%"
cd /d "%APP_ROOT%"

if not exist "%APP_ROOT%\node_modules\tsx\dist\cli.mjs" (
    call "%APP_ROOT%\SETUP_MEHREGAN.bat"
    exit /b %errorlevel%
)
if not exist "%APP_ROOT%\dist\index.html" (
    call "%APP_ROOT%\SETUP_MEHREGAN.bat"
    exit /b %errorlevel%
)

wscript.exe "%APP_ROOT%\launcher\silent-launch.vbs"
exit /b 0
