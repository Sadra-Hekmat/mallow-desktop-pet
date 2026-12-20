import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("companion", {
  setOutline: (visible: boolean) => ipcRenderer.invoke("pet:outline", visible),
  quit: () => ipcRenderer.invoke("app:quit"),
});
