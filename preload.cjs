require("electron").contextBridge.exposeInMainWorld("orbit", {
  exchange: (space, data) =>
    require("electron").ipcRenderer.invoke("exchange", space, data),
});
