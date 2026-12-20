import { contextBridge, ipcRenderer } from "electron";
type RuntimeState = {
  visible: boolean;
  development: boolean;
  previewClip: string | null;
  previewRevision: number;
};

ipcRenderer.on("pet:outline", (_event, visible: boolean) => {
  document.getElementById("root")?.classList.toggle("outlined", visible);
});
contextBridge.exposeInMainWorld("petRuntime", {
  getState: () => ipcRenderer.invoke("pet:get-runtime"),
  onStateChange: (listener: (state: RuntimeState) => void) => {
    const receive = (_event: Electron.IpcRendererEvent, state: RuntimeState) =>
      listener(state);
    ipcRenderer.on("pet:runtime", receive);
    return () => {
      ipcRenderer.removeListener("pet:runtime", receive);
    };
  },
});
