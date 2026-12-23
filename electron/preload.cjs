const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("catnessDesktop", {
  isDesktop: true,
  openExternal: (url) => ipcRenderer.invoke("catness:open-external", url),
  getInfo: () => ipcRenderer.invoke("catness:get-info"),
});
