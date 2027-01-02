const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vesperDesktop", Object.freeze({
  saveAiKey: key => ipcRenderer.invoke("vesper:ai-key-save", key),
  aiKeyStatus: () => ipcRenderer.invoke("vesper:ai-key-status"),
  removeAiKey: () => ipcRenderer.invoke("vesper:ai-key-remove"),
  queueList: () => ipcRenderer.invoke("vesper:queue-list"),
  queueAdd: payload => ipcRenderer.invoke("vesper:queue-add", payload),
  queueControl: payload => ipcRenderer.invoke("vesper:queue-control", payload),
  queueClearCompleted: () => ipcRenderer.invoke("vesper:queue-clear-completed"),
  onQueueState: callback => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("vesper:queue-state", listener);
    return () => ipcRenderer.removeListener("vesper:queue-state", listener);
  },
  createTab: payload => ipcRenderer.invoke("vesper:tab-create", payload),
  navigate: payload => ipcRenderer.invoke("vesper:tab-navigate", payload),
  closeTab: id => ipcRenderer.invoke("vesper:tab-close", id),
  back: id => ipcRenderer.invoke("vesper:tab-back", id),
  forward: id => ipcRenderer.invoke("vesper:tab-forward", id),
  reload: id => ipcRenderer.invoke("vesper:tab-reload", id),
  openExternal: url => ipcRenderer.invoke("vesper:open-external", url),
  setLayout: layout => ipcRenderer.send("vesper:layout", layout),
  onPopupRequested: callback => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("vesper:popup-requested", listener);
    return () => ipcRenderer.removeListener("vesper:popup-requested", listener);
  },
  onTabState: callback => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("vesper:tab-state", listener);
    return () => ipcRenderer.removeListener("vesper:tab-state", listener);
  },
  onTabError: callback => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("vesper:tab-error", listener);
    return () => ipcRenderer.removeListener("vesper:tab-error", listener);
  }
}));
