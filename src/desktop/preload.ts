import { contextBridge, ipcRenderer } from "electron";
import type { Corner, CompanionState } from "./surface";

contextBridge.exposeInMainWorld("companion", {
  getState: () => ipcRenderer.invoke("companion:get-state"),
  setOutline: (visible: boolean) => ipcRenderer.invoke("pet:outline", visible),
  setCorner: (corner: Corner) => ipcRenderer.invoke("pet:corner", corner),
  setVisibility: (visible: boolean) =>
    ipcRenderer.invoke("pet:visibility", visible),
  onStateChange: (listener: (state: CompanionState) => void) => {
    const receive = (
      _event: Electron.IpcRendererEvent,
      state: CompanionState,
    ) => listener(state);
    ipcRenderer.on("companion:state", receive);
    return () => {
      ipcRenderer.removeListener("companion:state", receive);
    };
  },
  quit: () => ipcRenderer.invoke("app:quit"),
});
