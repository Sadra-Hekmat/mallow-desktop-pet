import { contextBridge, ipcRenderer } from "electron";
import type { ContentAction, ContentCard } from "../core/content/presentation";

contextBridge.exposeInMainWorld("contentCard", {
  get: () => ipcRenderer.invoke("content:get-card"),
  act: (id: string, action: ContentAction) =>
    ipcRenderer.invoke("content:act", id, action),
  onChange: (listener: (card: ContentCard | null) => void) => {
    const receive = (
      _event: Electron.IpcRendererEvent,
      card: ContentCard | null,
    ) => listener(card);
    ipcRenderer.on("content:card", receive);
    return () => ipcRenderer.removeListener("content:card", receive);
  },
});
