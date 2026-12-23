import { Menu, Tray, nativeImage } from "electron";
import type { CompanionState } from "./surface";

type Actions = {
  show: () => void;
  hide: () => void;
  pause: () => void;
  resume: () => void;
  focus: () => void;
  reset: () => void;
  settings: () => void;
  quit: () => void;
};

let tray: Tray | undefined;
let menu: Menu | undefined;

// The menu can be inspected from the main process for integration checks.
export function currentTrayMenu() {
  return menu;
}

export function createCompanionTray(iconPath: string, actions: Actions) {
  const icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) throw new Error("Missing tray icon");
  tray = new Tray(icon);
  tray.setToolTip("Mallow");
  tray.on("double-click", actions.settings);
  return {
    refresh(state: CompanionState) {
      const displayName = state.name ?? "Mallow";
      tray?.setToolTip(displayName);
      const name =
        process.platform === "win32"
          ? displayName.replaceAll("&", "&&")
          : displayName;
      menu = Menu.buildFromTemplate([
        {
          id: "show",
          label: `Show ${name}`,
          enabled: !state.visible,
          click: actions.show,
        },
        {
          id: "hide",
          label: `Hide ${name}`,
          enabled: state.visible,
          click: actions.hide,
        },
        {
          id: "pause",
          label: `Pause ${name}`,
          enabled: !state.paused,
          click: actions.pause,
        },
        {
          id: "resume",
          label: `Resume ${name}`,
          enabled: state.paused,
          click: actions.resume,
        },
        {
          id: "focus",
          label: "Focus mode",
          type: "checkbox",
          checked: state.focusMode,
          click: actions.focus,
        },
        { id: "reset", label: "Reset position", click: actions.reset },
        { id: "settings", label: "Settings", click: actions.settings },
        { type: "separator" },
        { id: "quit", label: `Quit ${name}`, click: actions.quit },
      ]);
      tray?.setContextMenu(menu);
    },
    destroy() {
      tray?.destroy();
      tray = undefined;
      menu = undefined;
    },
  };
}
