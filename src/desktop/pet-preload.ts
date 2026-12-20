import { contextBridge, ipcRenderer } from "electron";
import type { PetNeeds } from "../core/behavior/needs";
type RuntimeState = {
  visible: boolean;
  development: boolean;
  previewClip: string | null;
  previewRevision: number;
  needs: PetNeeds;
  seed: number;
  suspended: boolean;
  resumeRevision: number;
};

ipcRenderer.on("pet:outline", (_event, visible: boolean) => {
  document.getElementById("root")?.classList.toggle("outlined", visible);
});
contextBridge.exposeInMainWorld("petRuntime", {
  getState: () => ipcRenderer.invoke("pet:get-runtime"),
  reportNeeds: (needs: PetNeeds, primary: string, mood: string) =>
    ipcRenderer.invoke("pet:report-needs", needs, primary, mood),
  onStateChange: (listener: (state: RuntimeState) => void) => {
    const receive = (_event: Electron.IpcRendererEvent, state: RuntimeState) =>
      listener(state);
    ipcRenderer.on("pet:runtime", receive);
    return () => {
      ipcRenderer.removeListener("pet:runtime", receive);
    };
  },
});
