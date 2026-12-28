import { Menu, nativeImage, Tray } from "electron";

import { pageMenuItems } from "./menu";

export function installTray(iconPath: string, actions: TrayActions): void {
  tray = new Tray(nativeImage.createFromPath(iconPath));
  tray.setToolTip("Todex");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open Todex", click: actions.showWindow },
      { type: "separator" },
      ...pageMenuItems(actions.openPage),
      { type: "separator" },
      { label: "Quit Todex", role: "quit" },
    ]),
  );
}

// A Tray without a reference is garbage-collected, and its icon disappears.
let tray: Tray | null = null;

type TrayActions = {
  showWindow: () => void;
  openPage: (path: string) => void;
};
