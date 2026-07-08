import { app, BrowserWindow, ipcMain, Menu, nativeImage, screen, Tray, powerMonitor } from "electron";
import { existsSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";
import { IPC_CHANNELS } from "./ipc/channels";

let widgetWindow: BrowserWindow | null = null;
let avatarWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let snoozedUntil = 0;
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // Check every 1 hour

const isDevelopment = !app.isPackaged;
const widgetSize = {
  width: 372,
  height: 224
};
const avatarSize = { width: 230, height: 290 };

function loadRenderer(window: BrowserWindow, mode: "panel" | "avatar"): void {
  if (isDevelopment && process.env.ELECTRON_RENDERER_URL) {
    window.loadURL(`${process.env.ELECTRON_RENDERER_URL}?mode=${mode}`);
  } else {
    window.loadFile(join(__dirname, "../renderer/index.html"), { query: { mode } });
  }
}

function createWidgetWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: widgetSize.width,
    height: widgetSize.height,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    transparent: true,
    hasShadow: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: join(__dirname, "../preload/preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  loadRenderer(window, "panel");

  window.once("ready-to-show", () => {
    positionWidgetOnScreen(window);
    window.showInactive();
  });

  return window;
}

function createAvatarWindow(): BrowserWindow {
  const window = new BrowserWindow({
    ...avatarSize,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: join(__dirname, "../preload/preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  loadRenderer(window, "avatar");
  window.once("ready-to-show", () => {
    const { x, y, width, height } = screen.getPrimaryDisplay().workArea;
    window.setPosition(x + width - avatarSize.width - 28, y + height - avatarSize.height - 28);
    window.showInactive();
  });

  return window;
}

function positionWidgetOnScreen(window: BrowserWindow): void {
  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.workArea;
  const margin = 24;

  window.setPosition(
    x + width - widgetSize.width - margin,
    y + height - widgetSize.height - margin,
    false
  );
}

function createFallbackTrayIcon() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="14" fill="#2F7D7E"/>
      <path d="M8 17h4l3-8 4 14 4-7h3" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;

  return nativeImage.createFromDataURL(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
}

function createTrayIcon() {
  const iconCandidates = [
    join(app.getAppPath(), "public", "icons", "tray.png"),
    join(__dirname, "../../public/icons/tray.png"),
    join(__dirname, "../renderer/icons/tray.png")
  ];

  const iconPath = iconCandidates.find((candidate) => existsSync(candidate));
  const icon = iconPath ? nativeImage.createFromPath(iconPath) : createFallbackTrayIcon();

  return icon.resize({ width: 16, height: 16 });
}

function positionWidgetWindow(window: BrowserWindow): void {
  if (avatarWindow) {
    const avatarBounds = avatarWindow.getBounds();
    const display = screen.getDisplayMatching(avatarBounds).workArea;
    const x = Math.min(
      Math.max(display.x + 12, avatarBounds.x - widgetSize.width - 12),
      display.x + display.width - widgetSize.width - 12
    );
    const y = Math.min(
      Math.max(display.y + 12, avatarBounds.y + avatarBounds.height - widgetSize.height),
      display.y + display.height - widgetSize.height - 12
    );
    window.setPosition(x, y, false);
    return;
  }

  const trayBounds = tray?.getBounds();
  const windowBounds = window.getBounds();

  if (!trayBounds) {
    window.center();
    return;
  }

  const x = Math.round(trayBounds.x + trayBounds.width / 2 - windowBounds.width / 2);
  const y = Math.round(trayBounds.y - windowBounds.height - 12);

  window.setPosition(Math.max(x, 12), Math.max(y, 12), false);
}

function toggleWidgetWindow(): void {
  if (!widgetWindow) {
    return;
  }

  if (widgetWindow.isVisible()) {
    widgetWindow.hide();
    return;
  }

  positionWidgetWindow(widgetWindow);
  widgetWindow.webContents.once("did-finish-load", () => {
    widgetWindow?.show();
    widgetWindow?.focus();
  });
  widgetWindow.webContents.reload();
}

function createTray(): void {
  tray = new Tray(createTrayIcon());
  tray.setToolTip("PulseAI");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open PulseAI", click: toggleWidgetWindow },
      { type: "separator" },
      { label: "Quit", click: () => app.quit() }
    ])
  );
  tray.on("click", toggleWidgetWindow);
}

async function checkCompletionStatus(username: string): Promise<boolean> {
  try {
    const res = await fetch(`http://localhost:5000/api/responses/today-status?username=${encodeURIComponent(username)}`);
    if (res.ok) {
      const data = await res.json();
      return data.completed === true;
    }
  } catch (err) {
    console.error("Failed to check completion status:", err);
  }
  return false;
}

function setupPeriodicChecker() {
  const checkAndShow = async () => {
    if (Date.now() < snoozedUntil) return;

    const hour = new Date().getHours();
    if (hour < 9 || hour >= 18) return; // 9 AM to 6 PM work hours

    const username = os.userInfo().username || "Workstation User";
    const completed = await checkCompletionStatus(username);
    
    if (!completed && widgetWindow && !widgetWindow.isVisible()) {
      positionWidgetWindow(widgetWindow);
      widgetWindow.webContents.reload();
      widgetWindow.showInactive();
    }
  };

  setInterval(checkAndShow, CHECK_INTERVAL_MS);

  powerMonitor.on("unlock-screen", () => {
    setTimeout(checkAndShow, 5000); // Small delay after unlock
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.widget.hide, () => {
    widgetWindow?.hide();
  });

  ipcMain.handle(IPC_CHANNELS.widget.toggle, toggleWidgetWindow);
  ipcMain.handle(IPC_CHANNELS.widget.quit, () => app.quit());
  ipcMain.handle(
    IPC_CHANNELS.widget.moveAvatar,
    (_event, delta: { x: number; y: number }) => {
      if (!avatarWindow || !Number.isFinite(delta.x) || !Number.isFinite(delta.y)) return;
      const [x, y] = avatarWindow.getPosition();
      avatarWindow.setPosition(Math.round(x + delta.x), Math.round(y + delta.y));
    }
  );

  ipcMain.handle(IPC_CHANNELS.widget.getUsername, () => {
    return os.userInfo().username || "Workstation User";
  });

  ipcMain.handle(IPC_CHANNELS.widget.snooze, (_event, hours: number) => {
    snoozedUntil = Date.now() + hours * 3600 * 1000;
    widgetWindow?.hide();
  });
}

app.whenReady().then(() => {
  widgetWindow = createWidgetWindow();
  // Avatar implementation is retained, but this notification opens directly.
  createTray();
  registerIpcHandlers();
  setupPeriodicChecker();
});

app.on("window-all-closed", () => {
  // Keep the tray process alive after the widget window is hidden or closed.
});

app.on("before-quit", () => {
  tray = null;
  avatarWindow = null;
});
