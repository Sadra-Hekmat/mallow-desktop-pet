interface Window {
  readonly companion: {
    setOutline(visible: boolean): Promise<boolean>;
    quit(): Promise<void>;
  };
}
