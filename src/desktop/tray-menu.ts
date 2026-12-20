import { Menu, Tray, nativeImage } from "electron";
import type { CompanionState } from "./surface";

type Actions = {
  show: () => void;
  hide: () => void;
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
      menu = Menu.buildFromTemplate([
        {
          id: "show",
          label: "Show Mallow",
          enabled: !state.visible,
          click: actions.show,
        },
        {
          id: "hide",
          label: "Hide Mallow",
          enabled: state.visible,
          click: actions.hide,
        },
        { id: "settings", label: "Settings", click: actions.settings },
        { type: "separator" },
        { id: "quit", label: "Quit Mallow", click: actions.quit },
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
