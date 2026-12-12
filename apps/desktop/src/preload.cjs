require("electron").contextBridge.exposeInMainWorld("orbit", {
  connect: (url) => require("electron").ipcRenderer.invoke("connect", url),
  exchange: (space, data) =>
    require("electron").ipcRenderer.invoke("exchange", space, data),
});
