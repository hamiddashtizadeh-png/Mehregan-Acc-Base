@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Mehregan ERP - Windows Portable EXE Builder

echo ================================================================
echo   Mehregan ERP - Single-File Windows Portable EXE Builder
echo ================================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  echo Please install Node.js LTS from https://nodejs.org and try again.
  echo.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm is not installed or not in PATH.
  echo Please reinstall Node.js from https://nodejs.org and try again.
  echo.
  pause
  exit /b 1
)

for /f "delims=" %%v in ('node -v') do echo [OK] Node.js: %%v
for /f "delims=" %%v in ('call npm -v') do echo [OK] npm: %%v
echo.

set CSC_IDENTITY_AUTO_DISCOVERY=false
echo [1/4] CSC_IDENTITY_AUTO_DISCOVERY=false

echo [2/4] Installing project dependencies (--legacy-peer-deps)...
call npm install --legacy-peer-deps
if errorlevel 1 (
  echo.
  echo [ERROR] npm install --legacy-peer-deps failed.
  pause
  exit /b 1
)

echo [3/4] Installing Electron & electron-builder (--legacy-peer-deps)...
call npm install -D --legacy-peer-deps electron electron-builder
if errorlevel 1 (
  echo.
  echo [ERROR] Installing electron / electron-builder failed.
  pause
  exit /b 1
)

echo [4/4] Building Portable EXE (dist + release)...
call npm run electron:build
if errorlevel 1 (
  echo.
  echo [ERROR] npm run electron:build failed.
  pause
  exit /b 1
)

echo.
echo ================================================================
echo   [SUCCESS] Portable .exe built inside the "release" folder!
echo ================================================================
if exist "%~dp0release" (
  explorer "%~dp0release"
)
echo.
pause
endlocal
