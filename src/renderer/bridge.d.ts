type Corner = "bottom-left" | "bottom-right";
interface CompanionState {
  corner: Corner;
  visible: boolean;
  outline: boolean;
  mood: string;
  activity: string;
}
interface PetRuntimeState {
  visible: boolean;
  development: boolean;
  previewClip: string | null;
  previewRevision: number;
  needs: import("../core/behavior/needs").PetNeeds;
  seed: number;
  suspended: boolean;
  resumeRevision: number;
}
interface Window {
  readonly petRuntime: {
    getState(): Promise<PetRuntimeState>;
    reportNeeds(
      needs: import("../core/behavior/needs").PetNeeds,
      primary: string,
      mood: string,
    ): Promise<void>;
    onStateChange(listener: (state: PetRuntimeState) => void): () => void;
  };
  readonly companion: {
    getState(): Promise<CompanionState>;
    setOutline?(visible: boolean): Promise<boolean>;
    setCorner(corner: Corner): Promise<Corner>;
    setVisibility(visible: boolean): Promise<boolean>;
    onStateChange(listener: (state: CompanionState) => void): () => void;
    preview?: {
      getClips(): Promise<{ clips: string[]; selected: string | null }>;
      play(clip: string | null): Promise<string | null>;
    };
    quit(): Promise<void>;
  };
}
