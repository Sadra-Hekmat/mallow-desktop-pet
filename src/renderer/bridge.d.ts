type Corner = "bottom-left" | "bottom-right";
type Edge = import("../core/movement/edges").Edge;
type PeekFrequency = import("../core/movement/edges").PeekFrequency;
type CompanionState = import("../desktop/surface").CompanionState;
interface PetRuntimeState {
  visible: boolean;
  paused: boolean;
  reducedMotion: boolean;
  muted: boolean;
  volume: number;
  development: boolean;
  previewClip: string | null;
  previewRevision: number;
  needs: import("../core/behavior/needs").PetNeeds;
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
}
interface Window {
  readonly contentCard: {
    get(): Promise<import("../core/content/presentation").ContentCard | null>;
    act(
      id: string,
      action: import("../core/content/presentation").ContentAction,
    ): Promise<boolean>;
    onChange(
      listener: (
        card: import("../core/content/presentation").ContentCard | null,
      ) => void,
    ): () => void;
  };
  readonly petRuntime: {
    getState(): Promise<PetRuntimeState>;
    beginEdge(
      edge: Edge,
      kind: "peek" | "spawn",
      revision: number,
      triggerRevision: number | null,
    ): Promise<{ corner: "left" | "right" | null } | null>;
    returnEdgeHome(revision: number): Promise<boolean>;
    getHitMasks(): Promise<import("../core/interaction/hit-regions").HitMasks>;
    hitFrame(
      clip: string,
      frame: string,
      mode: import("../core/interaction/hit-regions").HitMode,
      revision: number,
    ): Promise<void>;
    pointer(
      point: { x: number; y: number } | null,
      revision: number,
    ): Promise<void>;
    kissApproach(
      direction: "left" | "right",
      offset: number,
      revision: number,
    ): Promise<boolean>;
    walk(direction: "left" | "right", revision: number): Promise<boolean>;
    sampleCursor(
      revision: number,
    ): Promise<import("../core/movement/cursor").CursorCue | null>;
    pounce(
      direction: "left" | "right",
      intentionalMiss: boolean,
      revision: number,
    ): Promise<"hit" | "miss" | "cancelled">;
    reportNeeds(
      needs: import("../core/behavior/needs").PetNeeds,
      primary: string,
      mood: string,
    ): Promise<void>;
    onStateChange(listener: (state: PetRuntimeState) => void): () => void;
  };
  readonly companion: {
    getState(): Promise<CompanionState>;
    updateSettings(
      patch: Partial<import("../core/settings").UserSettings>,
    ): Promise<CompanionState>;
    content: {
      get(): Promise<import("../core/content/presentation").ContentSettings>;
      add(
        input: import("../core/content/reminders").ReminderInput,
      ): Promise<unknown>;
      edit(
        id: string,
        input: import("../core/content/reminders").ReminderInput,
      ): Promise<unknown>;
      remove(id: string): Promise<unknown>;
      setFacts(
        settings: Partial<import("../core/content/facts").FactSettings>,
      ): Promise<unknown>;
    };
    setOutline?(visible: boolean): Promise<boolean>;
    setCorner(corner: Corner): Promise<Corner>;
    resetPosition(): Promise<void>;
    setCursorPlay(enabled: boolean): Promise<boolean>;
    setFocusMode(enabled: boolean): Promise<boolean>;
    setClickReactions(enabled: boolean): Promise<boolean>;
    setPeekFrequency(frequency: PeekFrequency): Promise<PeekFrequency>;
    setVisibility(visible: boolean): Promise<boolean>;
    onStateChange(listener: (state: CompanionState) => void): () => void;
    preview?: {
      getClips(): Promise<{ clips: string[]; selected: string | null }>;
      play(clip: string | null): Promise<string | null>;
      triggerAffection(
        kind: "kiss-left" | "kiss-right" | "belly",
      ): Promise<void>;
      triggerEdge(edge: Edge): Promise<void>;
    };
    quit(): Promise<void>;
  };
}
