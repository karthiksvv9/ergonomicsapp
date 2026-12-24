import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage, screen } from 'electron';
import { Store } from '../src/store.mjs';
import { ReminderScheduler } from '../src/scheduler.mjs';
import { createTrayIconPngBuffer } from './tray-icon.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const POPOVER_WIDTH = 420;
const POPOVER_HEIGHT = 650;

let tray = null;
let mainWindow = null;
let scheduler = null;
let isPinned = false;
let isQuitting = false;
let lastShownAt = 0;
let trayTitleInterval = null;

function createTrayImage() {
  const pngBuffer = createTrayIconPngBuffer(36);
  const img = nativeImage.createFromBuffer(pngBuffer, { scaleFactor: 2.0 });
  if (process.platform === 'darwin') {
    img.setTemplateImage(true);
  }
  return img;
}

function positionWindowNearTray() {
  if (!mainWindow || !tray) return;
  const trayBounds = tray.getBounds();
  const winBounds = mainWindow.getBounds();
  const display = screen.getDisplayNearestPoint({
    x: trayBounds.x || 0,
    y: trayBounds.y || 0,
  });
  const work = display.workArea;

  let x;
  let y;
  if (!trayBounds.width && !trayBounds.height) {
    // Fallback if macOS menu bar has not reported tray bounds yet: anchor top-right
    x = work.x + work.width - winBounds.width - 12;
    y = work.y + 8;
  } else {
    x = Math.round(trayBounds.x + trayBounds.width / 2 - winBounds.width / 2);
    if (process.platform === 'darwin') {
      y = Math.round(trayBounds.y + trayBounds.height + 6);
    } else if (trayBounds.y > work.y + work.height / 2) {
      y = Math.round(trayBounds.y - winBounds.height - 8);
    } else {
      y = Math.round(trayBounds.y + trayBounds.height + 8);
    }
  }

  x = Math.max(work.x + 8, Math.min(x, work.x + work.width - winBounds.width - 8));
  y = Math.max(work.y + 8, Math.min(y, work.y + work.height - winBounds.height - 8));

  mainWindow.setPosition(x, y, false);
}

function showPopover(routineId) {
  if (!mainWindow) return;
  positionWindowNearTray();
  if (routineId) {
    mainWindow.webContents.send('deskwell:selectRoutine', routineId);
  }
  lastShownAt = Date.now();
  if (process.platform === 'darwin') {
    app.focus({ steal: true });
  }
  mainWindow.show();
  mainWindow.focus();
}

function togglePopover() {
  if (!mainWindow) return;
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    showPopover();
  }
}

function updateTrayReadout() {
  if (!tray || !scheduler) return;
  const state = scheduler.getState();
  const { config, timers } = state;

  if (config.paused) {
    if (process.platform === 'darwin') tray.setTitle(' Paused');
    tray.setToolTip(`${config.companyName} · DeskWell (Paused)`);
    return;
  }

  const nextMs = Math.min(
    timers.water.remainingMs,
    timers.eye.remainingMs,
    timers.stand.remainingMs,
    timers.stretch.remainingMs,
    timers.walk.remainingMs
  );
  const mins = Math.max(1, Math.ceil(nextMs / 60_000));
  if (process.platform === 'darwin') {
    tray.setTitle(` ${mins}m`);
  }
  tray.setToolTip(`${config.companyName} · Next DeskWell break in ${mins}m`);
}

function buildTrayMenu() {
  const state = scheduler.getState();
  const paused = state.config.paused;

  return Menu.buildFromTemplate([
    {
      label: mainWindow?.isVisible() ? 'Hide DeskWell' : 'Open DeskWell',
      click: () => togglePopover(),
    },
    { type: 'separator' },
    {
      label: 'Drink Water (+1 Glass)',
      click: () => {
        scheduler.completeAction('water');
        showPopover('drink-water');
      },
    },
    {
      label: 'Practice: Eye Blink & Roll',
      click: () => {
        const reminder = scheduler.triggerNow('eye', 'clockwise-eye-rolls');
        showPopover(reminder.routineId);
      },
    },
    {
      label: 'Practice: Stand Up & Raise Desk (20m)',
      click: () => {
        const reminder = scheduler.triggerNow('stand', 'stand-up-from-desk');
        showPopover(reminder.routineId);
      },
    },
    {
      label: 'Practice: 1h Office Walk',
      click: () => {
        const reminder = scheduler.triggerNow('walk', 'hourly-office-walk');
        showPopover(reminder.routineId);
      },
    },
    {
      label: 'Practice: Posture & Stretch',
      click: () => {
        const reminder = scheduler.triggerNow('stretch');
        showPopover(reminder.routineId);
      },
    },
    { type: 'separator' },
    {
      label: paused ? 'Resume Reminders' : 'Pause Reminders',
      click: () => {
        scheduler.updateConfig({ paused: !paused });
        rebuildTrayMenu();
      },
    },
    {
      label: 'Quit DeskWell',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
}

function rebuildTrayMenu() {
  if (!tray) return;
  if (process.platform !== 'darwin') {
    tray.setContextMenu(buildTrayMenu());
  }
}

function showNativeNotification({ title, subtitle, message, sound, routineId }) {
  if (!Notification.isSupported()) return Promise.resolve(false);

  const n = new Notification({
    title,
    subtitle,
    body: message,
    silent: !sound,
  });
  n.on('click', () => {
    showPopover(routineId);
  });
  n.show();
  return Promise.resolve(true);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: POPOVER_WIDTH,
    height: POPOVER_HEIGHT,
    show: false,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: '#f7f8fa',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.platform === 'darwin') {
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  mainWindow.loadFile(path.join(PUBLIC_DIR, 'index.html'));

  mainWindow.on('blur', () => {
    if (Date.now() - lastShownAt < 600) return;
    if (!isPinned && !isQuitting && mainWindow?.isVisible()) {
      mainWindow.hide();
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function wireIpc() {
  ipcMain.handle('deskwell:getState', () => ({
    ...scheduler.getState(),
    pinned: isPinned,
  }));

  ipcMain.handle('deskwell:updateSettings', (_evt, patch) => {
    const state = scheduler.updateConfig(patch);
    updateTrayReadout();
    rebuildTrayMenu();
    return { ...state, pinned: isPinned };
  });

  ipcMain.handle('deskwell:completeAction', (_evt, type) => {
    const state = scheduler.completeAction(type);
    updateTrayReadout();
    return { ...state, pinned: isPinned };
  });

  ipcMain.handle('deskwell:snoozeAction', (_evt, type, minutes) => {
    const state = scheduler.snoozeAction(type, minutes);
    updateTrayReadout();
    return { ...state, pinned: isPinned };
  });

  ipcMain.handle('deskwell:triggerNow', (_evt, type, routineId) => {
    const reminder = scheduler.triggerNow(type, routineId);
    updateTrayReadout();
    return { reminder, state: { ...scheduler.getState(), pinned: isPinned } };
  });

  ipcMain.handle('deskwell:dismissReminder', () => {
    const state = scheduler.dismissActiveReminder();
    return { ...state, pinned: isPinned };
  });

  ipcMain.handle('deskwell:testNotification', (_evt, type = 'water') => {
    const reminder = scheduler.fireReminder(type, { notifyOs: true });
    return { reminder, state: { ...scheduler.getState(), pinned: isPinned } };
  });

  ipcMain.handle('deskwell:togglePin', () => {
    isPinned = !isPinned;
    mainWindow?.webContents.send('deskwell:pinChanged', isPinned);
    return isPinned;
  });

  ipcMain.handle('deskwell:hideWindow', () => {
    mainWindow?.hide();
  });

  ipcMain.handle('deskwell:quit', () => {
    isQuitting = true;
    app.quit();
  });
}

if (process.env.DESKWELL_HOME) {
  app.setPath('userData', path.join(process.env.DESKWELL_HOME, 'electron-userdata'));
}

const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showPopover();
  });

  app.whenReady().then(() => {
    if (process.platform === 'darwin' && app.dock) {
      app.dock.hide();
    }
    app.setName('DeskWell');

    const store = new Store();
    fs.writeFileSync(
      store.pidPath,
      JSON.stringify({ pid: process.pid, startedAt: Date.now() }) + '\n',
      'utf8'
    );
    app.once('will-quit', () => {
      try {
        const raw = JSON.parse(fs.readFileSync(store.pidPath, 'utf8'));
        if (raw?.pid === process.pid) fs.unlinkSync(store.pidPath);
      } catch {
        // ignore
      }
    });
    scheduler = new ReminderScheduler({
      store,
      notifier: (opts) => {
        const active = scheduler.activeReminder;
        return showNativeNotification({ ...opts, routineId: active?.routineId });
      },
      openBrowser: null,
      getBaseUrl: () => '',
    });

    createWindow();
    wireIpc();

    tray = new Tray(createTrayImage());
    tray.on('click', () => togglePopover());
    tray.on('right-click', () => {
      tray.popUpContextMenu(buildTrayMenu());
    });
    rebuildTrayMenu();

    scheduler.on('state', (state) => {
      updateTrayReadout();
      mainWindow?.webContents.send('deskwell:state', { ...state, pinned: isPinned });
    });

    scheduler.on('reminder', (reminder) => {
      updateTrayReadout();
      mainWindow?.webContents.send('deskwell:reminder', reminder);
      if (scheduler.config.autoOpenOnBreak) {
        showPopover(reminder.routineId);
      }
    });

    scheduler.start();
    updateTrayReadout();
    trayTitleInterval = setInterval(updateTrayReadout, 15_000);

    // Show popover once on first launch unless --tray-only is passed
    if (!process.argv.includes('--tray-only')) {
      mainWindow.once('ready-to-show', () => {
        showPopover();
      });
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;
    if (trayTitleInterval) clearInterval(trayTitleInterval);
    scheduler?.stop();
  });

  app.on('window-all-closed', (e) => {
    // Keep running in tray even when window is hidden/closed
    e.preventDefault();
  });
}
