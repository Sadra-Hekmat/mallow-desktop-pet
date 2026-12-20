type Corner = "bottom-left" | "bottom-right";
interface CompanionState {
  corner: Corner;
  visible: boolean;
  outline: boolean;
}
interface Window {
  readonly companion: {
    getState(): Promise<CompanionState>;
    setOutline(visible: boolean): Promise<boolean>;
    setCorner(corner: Corner): Promise<Corner>;
    setVisibility(visible: boolean): Promise<boolean>;
    onStateChange(listener: (state: CompanionState) => void): () => void;
    quit(): Promise<void>;
  };
}
