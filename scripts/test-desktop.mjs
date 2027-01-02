import assert from "node:assert/strict";
import fs from "node:fs";

const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const main = fs.readFileSync("electron/main.cjs", "utf8");
const preload = fs.readFileSync("electron/preload.cjs", "utf8");
const component = fs.readFileSync("src/components/VesperBrowser.jsx", "utf8");
assert.equal(pkg.main, "electron/main.cjs");
assert.ok(pkg.devDependencies.electron, "Electron must be installed for desktop packaging.");
assert.ok(pkg.build.linux.target.includes("AppImage") && pkg.build.win.target.includes("nsis") && pkg.build.mac.target.includes("dmg"), "Desktop packaging must cover Linux, Windows and macOS.");
assert.ok(main.includes("new WebContentsView"), "Website tabs must use the Chromium WebContentsView engine.");
assert.ok(main.includes("contextIsolation: true") && main.includes("sandbox: true") && main.includes("nodeIntegration: false"), "Browser UI and page renderers must use hardened Electron settings.");
assert.ok(main.includes('["http:", "https:"]'), "Only HTTP and HTTPS destinations may load in browser tabs.");
assert.ok(main.includes("vesper:popup-requested"), "Popup requests must return to the tab manager.");
assert.ok(preload.includes("contextBridge.exposeInMainWorld") && !preload.includes("ipcRenderer: ipcRenderer"), "Renderer receives a narrow IPC bridge, not raw IPC.");
assert.ok(component.includes("const MAX_TABS = 8"), "Vesper must cap each workspace at eight tabs.");
assert.ok(component.includes("STORAGE_KEY") && component.includes("localStorage.setItem"), "Workspace state must persist locally.");
assert.ok(component.includes("api.onPopupRequested"), "Popup-created tabs must pass through the workspace tab limit.");
assert.ok(component.includes('sandbox="allow-forms allow-scripts allow-popups"'), "Embedded fallback must remain sandboxed.");
console.log("PASS: Vesper desktop runtime, secure renderer boundaries, popup routing, persistence and per-workspace tab limit.");

const aiHandlers=["vesper:ai-key-save","vesper:ai-key-status","vesper:ai-key-remove","vesper:queue-add","vesper:queue-control","vesper:queue-list"];
for(const handler of aiHandlers)assert.ok(main.includes(handler),"Missing IPC handler "+handler);
assert.ok(main.includes("safeStorage.encryptString")&&main.includes("safeStorage.decryptString"),"API keys must use OS-backed encrypted storage.");
assert.ok(main.includes("https://api.openai.com/v1/chat/completions"),"Queue must execute OpenAI requests.");
assert.ok(main.includes("sort((a,b)=>(b.priority||0)-(a.priority||0)||a.createdAt-b.createdAt)"),"Queue must order by priority then FIFO.");
assert.ok(preload.includes("saveAiKey")&&preload.includes("queueAdd")&&preload.includes("onQueueState"),"Preload must expose key and queue operations.");
assert.ok(component.includes("Connect OpenAI")&&component.includes("Vesper Task Queue"),"UI must expose credential setup and task queue.");
