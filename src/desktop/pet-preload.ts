import { contextBridge, ipcRenderer } from "electron";
import type { PetNeeds } from "../core/behavior/needs";
import type { Edge, PeekFrequency } from "../core/movement/edges";
type RuntimeState = {
  visible: boolean;
  paused: boolean;
  reducedMotion: boolean;
  muted: boolean;
  volume: number;
  development: boolean;
  previewClip: string | null;
  previewRevision: number;
  needs: PetNeeds;
  seed: number;
  suspended: boolean;
  resumeRevision: number;
  movementRevision: number;
  playRevision: number;
  cursorPlay: boolean;
  pounceEnabled: boolean;
  focusMode: boolean;
  clickReactions: boolean;
  peekFrequency: PeekFrequency;
  edgeDirections: Edge[];
  edgeActive: Edge | null;
  edgeTrigger: { edge: Edge; kind: "peek" | "spawn"; revision: number } | null;
  affectionTrigger: {
    kind: "kiss-left" | "kiss-right" | "belly";
    revision: number;
  } | null;
  walkDirections: ("left" | "right")[];
  contentAnimation:
    import("../core/content/presentation").ContentAnimation | null;
};

ipcRenderer.on("pet:outline", (_event, visible: boolean) => {
  document.getElementById("root")?.classList.toggle("outlined", visible);
});
contextBridge.exposeInMainWorld("petRuntime", {
  getState: () => ipcRenderer.invoke("pet:get-runtime"),
  beginEdge: (
    edge: Edge,
    kind: "peek" | "spawn",
    revision: number,
    triggerRevision: number | null,
  ) =>
    ipcRenderer.invoke("pet:edge-begin", edge, kind, revision, triggerRevision),
  returnEdgeHome: (revision: number) =>
    ipcRenderer.invoke("pet:edge-home", revision),
  getHitMasks: () => ipcRenderer.invoke("pet:hit-masks"),
  hitFrame: (
    clip: string,
    frame: string,
    mode: "none" | "body" | "belly",
    revision: number,
  ) => ipcRenderer.invoke("pet:hit-frame", clip, frame, mode, revision),
  pointer: (point: { x: number; y: number } | null, revision: number) =>
    ipcRenderer.invoke("pet:pointer", point, revision),
  kissApproach: (
    direction: "left" | "right",
    offset: number,
    revision: number,
  ) => ipcRenderer.invoke("pet:kiss-approach", direction, offset, revision),
  walk: (direction: "left" | "right", revision: number) =>
    ipcRenderer.invoke("pet:walk", direction, revision),
  sampleCursor: (revision: number) =>
    ipcRenderer.invoke("pet:cursor-sample", revision),
  pounce: (
    direction: "left" | "right",
    intentionalMiss: boolean,
    revision: number,
  ) => ipcRenderer.invoke("pet:pounce", direction, intentionalMiss, revision),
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
