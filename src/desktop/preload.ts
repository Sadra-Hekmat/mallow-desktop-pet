import { contextBridge, ipcRenderer } from "electron";
import type { Corner, CompanionState } from "./surface";

contextBridge.exposeInMainWorld("companion", {
  getState: () => ipcRenderer.invoke("companion:get-state"),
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
  ...(process.argv.includes("--mallow-animation-debug")
    ? {
        setOutline: (visible: boolean) =>
          ipcRenderer.invoke("pet:outline", visible),
        preview: {
          getClips: () => ipcRenderer.invoke("preview:get-clips"),
          play: (clip: string | null) =>
            ipcRenderer.invoke("preview:play", clip),
        },
      }
    : {}),
  quit: () => ipcRenderer.invoke("app:quit"),
});
