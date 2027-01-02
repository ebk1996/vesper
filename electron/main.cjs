const { app, BrowserWindow, WebContentsView, ipcMain, shell, session } = require("electron");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const isDev = !app.isPackaged;
const views = new Map();
let mainWindow;
let activeLayout = [];

function safeWebUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    const query = String(value || "").trim();
    if (!query) return null;
    if (/\s/.test(query) || !query.includes(".")) return "https://duckduckgo.com/?q=" + encodeURIComponent(query);
    try {
      const url = new URL("https://" + query);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }
}

function applyLayout(layout = activeLayout) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const byId = new Map((Array.isArray(layout) ? layout : []).map(item => [String(item.id), item]));
  for (const [id, view] of views) {
    const rect = byId.get(id);
    if (!rect || !Number.isFinite(rect.width) || !Number.isFinite(rect.height) || rect.width < 1 || rect.height < 1) {
      view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
      continue;
    }
    view.setBounds({
      x: Math.max(0, Math.round(rect.x)),
      y: Math.max(0, Math.round(rect.y)),
      width: Math.max(0, Math.round(rect.width)),
      height: Math.max(0, Math.round(rect.height))
    });
  }
}

function createBrowserTab(id, initialUrl = "https://fleet.novacode.win/") {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  const tabId = String(id || randomUUID()).slice(0, 100);
  if (views.has(tabId)) return tabId;
  const view = new WebContentsView({
    webPreferences: {
      partition: "persist:vesper-browser",
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });
  views.set(tabId, view);
  mainWindow.contentView.addChildView(view);
  view.setBounds({ x: 0, y: 0, width: 0, height: 0 });

  const safeInitial = safeWebUrl(initialUrl);
  if (safeInitial) view.webContents.loadURL(safeInitial);
  view.webContents.setWindowOpenHandler(({ url }) => {
    const nextUrl = safeWebUrl(url);
    if (nextUrl && mainWindow && !mainWindow.isDestroyed()) {
      const nextId = randomUUID();
      createBrowserTab(nextId, nextUrl);
      mainWindow.webContents.send("vesper:tab-opened", { id: nextId, url: nextUrl, title: "New tab" });
      activeLayout = [{ id: nextId, x: 0, y: 0, width: 0, height: 0 }];
    }
    return { action: "deny" };
  });
  const publish = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("vesper:tab-state", {
        id: tabId,
        title: view.webContents.getTitle() || "New tab",
        url: view.webContents.getURL()
      });
    }
  };
  view.webContents.on("page-title-updated", publish);
  view.webContents.on("did-navigate", publish);
  view.webContents.on("did-navigate-in-page", publish);
  const blockUnsafe = (event, target) => {
    if (!safeWebUrl(target)) event.preventDefault();
  };
  view.webContents.on("will-navigate", blockUnsafe);
  view.webContents.on("will-redirect", blockUnsafe);
  view.webContents.on("render-process-gone", () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("vesper:tab-error", { id: tabId, message: "This page renderer stopped. Reload the tab to try again." });
  });
  return tabId;
}

function closeBrowserTab(id) {
  const tabId = String(id || "");
  const view = views.get(tabId);
  if (!view) return;
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.contentView.removeChildView(view);
  view.webContents.close();
  views.delete(tabId);
  activeLayout = activeLayout.filter(item => item.id !== tabId);
  applyLayout();
}

function registerIpc() {
  ipcMain.handle("vesper:tab-create", (_event, payload = {}) => {
    const id = createBrowserTab(payload.id, payload.url);
    if (!id) throw new Error("Browser window is not ready.");
    return id;
  });
  ipcMain.handle("vesper:tab-navigate", async (_event, payload = {}) => {
    const view = views.get(String(payload.id || ""));
    const url = safeWebUrl(payload.url);
    if (!view || !url) throw new Error("A valid HTTP(S) address is required.");
    await view.webContents.loadURL(url);
    return { id: String(payload.id), url };
  });
  ipcMain.handle("vesper:tab-close", (_event, id) => closeBrowserTab(id));
  ipcMain.handle("vesper:tab-back", (_event, id) => {
    const view = views.get(String(id || ""));
    if (view && view.webContents.canGoBack()) view.webContents.goBack();
  });
  ipcMain.handle("vesper:tab-forward", (_event, id) => {
    const view = views.get(String(id || ""));
    if (view && view.webContents.canGoForward()) view.webContents.goForward();
  });
  ipcMain.handle("vesper:tab-reload", (_event, id) => {
    const view = views.get(String(id || ""));
    if (view) view.webContents.reload();
  });
  ipcMain.handle("vesper:open-external", async (_event, value) => {
    const url = safeWebUrl(value);
    if (!url) throw new Error("Only HTTP and HTTPS links can be opened externally.");
    await shell.openExternal(url);
  });
  ipcMain.on("vesper:layout", (_event, layout) => {
    activeLayout = Array.isArray(layout) ? layout.slice(0, 2) : [];
    applyLayout(activeLayout);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 620,
    backgroundColor: "#080f1b",
    title: "Vesper Browser",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (isDev && url.startsWith("http://127.0.0.1:5173/")) return;
    event.preventDefault();
  });
  if (isDev) mainWindow.loadURL("http://127.0.0.1:5173");
  else mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  mainWindow.on("resize", () => applyLayout());
  mainWindow.on("closed", () => {
    for (const id of [...views.keys()]) closeBrowserTab(id);
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  registerIpc();
  session.fromPartition("persist:vesper-browser");
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("before-quit", () => {
  for (const id of [...views.keys()]) closeBrowserTab(id);
});
