const { app, BrowserWindow, WebContentsView, ipcMain, shell, session } = require("electron");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");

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
      mainWindow.webContents.send("vesper:popup-requested", { url: nextUrl });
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


// Secure local key vault and persistent sequential task queue.
const queueFile = () => path.join(app.getPath("userData"), "vesper-ai-queue.json");
const keyFile = () => path.join(app.getPath("userData"), "vesper-openai-key.bin");
let queueState = { paused: false, jobs: [] }, queueBusy = false, queueLoaded = false;
function readQueue() {
  if (queueLoaded) return; queueLoaded = true;
  try {
    const parsed = JSON.parse(fs.readFileSync(queueFile(), "utf8"));
    if (parsed && Array.isArray(parsed.jobs)) {
      queueState = { paused: Boolean(parsed.paused), jobs: parsed.jobs.slice(-200) };
      for (const job of queueState.jobs) if (job.status === "running") job.status = "queued";
    }
  } catch {}
}
function saveQueue() {
  fs.mkdirSync(path.dirname(queueFile()), { recursive: true });
  const temp = queueFile() + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(queueState), { mode: 0o600 });
  fs.renameSync(temp, queueFile());
}
function emitQueue() {
  saveQueue();
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("vesper:queue-state", safeQueueSnapshot());
}
function safeQueueSnapshot() {
  readQueue();
  return { paused: queueState.paused, jobs: queueState.jobs.map(({id,prompt,model,priority,status,createdAt,updatedAt,result,error})=>({id,prompt,model,priority,status,createdAt,updatedAt,result,error})) };
}
async function runQueue() {
  readQueue();
  if (queueBusy || queueState.paused || !fs.existsSync(keyFile())) return;
  const job = queueState.jobs.filter(item=>item.status==="queued").sort((a,b)=>(b.priority||0)-(a.priority||0)||a.createdAt-b.createdAt)[0];
  if (!job) return;
  queueBusy=true; job.status="running"; job.updatedAt=Date.now(); emitQueue();
  try {
    const { safeStorage } = require("electron");
    if (!safeStorage.isEncryptionAvailable()) throw new Error("OS secure credential storage is unavailable.");
    const apiKey=safeStorage.decryptString(fs.readFileSync(keyFile()));
    const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model:job.model,messages:[{role:"system",content:"You are Vesper, a focused work assistant. Be accurate, concise, and produce actionable outputs."},{role:"user",content:job.prompt}]}),signal:AbortSignal.timeout(120000)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error?.message||"OpenAI request failed ("+response.status+").");
    job.result=String(data.choices?.[0]?.message?.content||"");
    if(!job.result) throw new Error("The model returned an empty response.");
    job.status="completed";
  } catch(error) { job.status="failed"; job.error=String(error?.message||"Task failed").slice(0,500); }
  finally { job.updatedAt=Date.now(); queueBusy=false; emitQueue(); setTimeout(()=>runQueue(),150); }
}

function registerIpc() {
  ipcMain.handle("vesper:ai-key-save", async (_event, value) => {
    const { safeStorage } = require("electron");
    if (!safeStorage.isEncryptionAvailable()) throw new Error("OS secure credential storage is unavailable.");
    const key=String(value||"").trim();
    if(!/^sk-[A-Za-z0-9_-]{20,}$/.test(key)) throw new Error("Enter a valid OpenAI project API key.");
    const check=await fetch("https://api.openai.com/v1/models",{headers:{"Authorization":"Bearer "+key},signal:AbortSignal.timeout(20000)});
    if(!check.ok){const data=await check.json().catch(()=>({}));throw new Error(data.error?.message||"OpenAI rejected this key ("+check.status+").");}
    fs.mkdirSync(path.dirname(keyFile()),{recursive:true});
    fs.writeFileSync(keyFile(),safeStorage.encryptString(key),{mode:0o600});
    runQueue(); return {connected:true};
  });
  ipcMain.handle("vesper:ai-key-status",()=>{const {safeStorage}=require("electron");return {connected:safeStorage.isEncryptionAvailable()&&fs.existsSync(keyFile()),secureStorage:safeStorage.isEncryptionAvailable()};});
  ipcMain.handle("vesper:ai-key-remove",()=>{if(fs.existsSync(keyFile()))fs.unlinkSync(keyFile());return {connected:false};});
  ipcMain.handle("vesper:queue-list",()=>safeQueueSnapshot());
  ipcMain.handle("vesper:queue-add",(_event,payload={})=>{
    readQueue();const prompt=String(payload.prompt||"").trim();
    if(!prompt||prompt.length>30000)throw new Error("Task must contain 1–30,000 characters.");
    if(!fs.existsSync(keyFile()))throw new Error("Connect your OpenAI API key first.");
    if(queueState.jobs.filter(j=>["queued","running"].includes(j.status)).length>=50)throw new Error("The active queue is full (50 tasks).");
    queueState.jobs.push({id:randomUUID(),prompt,model:["gpt-4.1-mini","gpt-4.1","o4-mini"].includes(payload.model)?payload.model:"gpt-4.1-mini",priority:Math.max(0,Math.min(5,Number(payload.priority)||0)),status:"queued",createdAt:Date.now(),updatedAt:Date.now(),result:"",error:""});
    queueState.jobs=queueState.jobs.slice(-200);emitQueue();runQueue();return safeQueueSnapshot();
  });
  ipcMain.handle("vesper:queue-control",(_event,payload={})=>{
    readQueue();const action=String(payload.action||"");
    if(action==="pause")queueState.paused=true;
    else if(action==="resume")queueState.paused=false;
    else {const job=queueState.jobs.find(j=>j.id===payload.id);if(!job)throw new Error("Task not found.");
      if(action==="retry"&&job.status==="failed"){job.status="queued";job.error="";}
      else if(action==="cancel"&&job.status==="queued")job.status="cancelled";
      else if(action==="remove"&&job.status!=="running")queueState.jobs=queueState.jobs.filter(j=>j.id!==payload.id);
      else throw new Error("That action is unavailable for this task.");}
    emitQueue();if(!queueState.paused)runQueue();return safeQueueSnapshot();
  });
  ipcMain.handle("vesper:queue-clear-completed",()=>{readQueue();queueState.jobs=queueState.jobs.filter(j=>!["completed","cancelled"].includes(j.status));emitQueue();return safeQueueSnapshot();});
  ipcMain.handle("vesper:tab-create", (_event, payload = {}) => {
    const id = createBrowserTab(payload.id, payload.url);
    if (!id) throw new Error("Browser window is not ready.");
    return id;
  });
  ipcMain.handle("vesper:tab-navigate", async (_event, payload = {}) => {
    const tabId = String(payload.id || "");
    const url = safeWebUrl(payload.url);
    if (!tabId || !url) throw new Error("A valid HTTP(S) address is required.");
    if (!views.has(tabId)) createBrowserTab(tabId, url);
    const view = views.get(tabId);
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
  readQueue();
  runQueue();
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
