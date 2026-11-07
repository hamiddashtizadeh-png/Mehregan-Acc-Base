/**
 * Mehregan ERP - Standalone Electron Entry Point
 * سامانه حسابداری و مدیریت کسب‌وکار مهرگان - مدخل مستقل الکترون
 */

const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const http = require('http');

let mainWindow = null;
const SERVER_URL = 'http://localhost:3000';

function checkServerReady(callback, retries = 25) {
  http.get(SERVER_URL, (res) => {
    callback(true);
  }).on('error', () => {
    if (retries > 0) {
      setTimeout(() => checkServerReady(callback, retries - 1), 800);
    } else {
      callback(false);
    }
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    title: 'سامانه حسابداری و مدیریت سازمانی مهرگان',
    backgroundColor: '#0f172a',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Native application menu in Persian
  const template = [
    {
      label: 'عملیات سیستم',
      submenu: [
        {
          label: 'تازه‌سازی صفحه (Reload)',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow.reload(),
        },
        {
          label: 'چاپ صفحه و اسناد (Print)',
          accelerator: 'CmdOrCtrl+P',
          click: () => mainWindow.webContents.send('trigger-print'),
        },
        { type: 'separator' },
        {
          label: 'خروج از مهرگان',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'نمایش',
      submenu: [
        { label: 'بزرگنمایی (Zoom In)', role: 'zoomIn' },
        { label: 'کوچک‌نمایی (Zoom Out)', role: 'zoomOut' },
        { label: 'اندازه واقعی (Reset Zoom)', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'تمام صفحه (Full Screen)', role: 'togglefullscreen' },
      ],
    },
    {
      label: 'راهنما و پشتیبانی',
      submenu: [
        {
          label: 'درباره سامانه مهرگان',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'سامانه حسابداری و مدیریت سازمانی مهرگان',
              message: 'نسخه Enterprise Edition\nبرنامه‌نویس و مالک فنی: حمید دشتی‌زاده\nشماره پشتیبانی: 09171791315',
              buttons: ['بستن'],
            });
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  // Load backend server
  mainWindow.loadURL(SERVER_URL);

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  // Handle external link clicks
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    checkServerReady((isReady) => {
      createMainWindow();
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
