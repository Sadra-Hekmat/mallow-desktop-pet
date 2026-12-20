import { ipcRenderer } from "electron";

ipcRenderer.on("pet:outline", (_event, visible: boolean) => {
  document.getElementById("root")?.classList.toggle("outlined", visible);
});
