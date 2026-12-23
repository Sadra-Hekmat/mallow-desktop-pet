import { contextBridge, ipcRenderer } from "electron";
import type { Corner, CompanionState } from "./surface";

import type { Edge, PeekFrequency } from "../core/movement/edges";

contextBridge.exposeInMainWorld("companion", {
  getState: () => ipcRenderer.invoke("companion:get-state"),
  updateSettings: (patch: unknown) =>
    ipcRenderer.invoke("companion:update-settings", patch),
  content: {
    get: () => ipcRenderer.invoke("content:settings"),
    add: (input: unknown) => ipcRenderer.invoke("content:add-reminder", input),
    edit: (id: string, input: unknown) =>
      ipcRenderer.invoke("content:edit-reminder", id, input),
    remove: (id: string) => ipcRenderer.invoke("content:remove-reminder", id),
    setFacts: (settings: unknown) =>
      ipcRenderer.invoke("content:fact-settings", settings),
  },
  setCorner: (corner: Corner) => ipcRenderer.invoke("pet:corner", corner),
  resetPosition: () => ipcRenderer.invoke("pet:reset-position"),
  setCursorPlay: (enabled: boolean) =>
    ipcRenderer.invoke("pet:cursor-play", enabled),
  setFocusMode: (enabled: boolean) =>
    ipcRenderer.invoke("pet:focus-mode", enabled),
  setClickReactions: (enabled: boolean) =>
    ipcRenderer.invoke("pet:click-reactions", enabled),
  setPeekFrequency: (frequency: PeekFrequency) =>
    ipcRenderer.invoke("pet:peek-frequency", frequency),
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
          triggerEdge: (edge: Edge) => ipcRenderer.invoke("preview:edge", edge),
          triggerAffection: (kind: "kiss-left" | "kiss-right" | "belly") =>
            ipcRenderer.invoke("preview:affection", kind),
        },
      }
    : {}),
  quit: () => ipcRenderer.invoke("app:quit"),
});
