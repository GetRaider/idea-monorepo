import {
  Menu,
  nativeImage,
  Tray,
  type MenuItemConstructorOptions,
} from "electron";

import { sessionClock, type ExecutionSession } from "./execution-session";
import { pageMenuItems } from "./menu";
import type { WebCommand } from "./web-bridge";

export function installTray(
  iconPath: string,
  actions: TrayActions,
): StatusTray {
  // A Tray without a reference is garbage-collected: the returned object keeps it.
  const tray = new Tray(nativeImage.createFromPath(iconPath));
  let timer: NodeJS.Timeout | undefined;
  tray.setToolTip("Todex");

  const showSession = (session: ExecutionSession | null) => {
    clearInterval(timer);
    const showClock = () => tray.setTitle(...trayTitle(session));
    showClock();
    if (session?.isRunning) timer = setInterval(showClock, 1000);
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: "Open Todex", click: actions.showWindow },
        { type: "separator" },
        ...(session ? sessionMenuItems(session, actions) : []),
        ...pageMenuItems(actions.openPage),
        { type: "separator" },
        { label: "Quit Todex", role: "quit" },
      ]),
    );
  };
  showSession(null);
  return { showSession };
}

function trayTitle(
  session: ExecutionSession | null,
): Parameters<Tray["setTitle"]> {
  if (!session) return [""];
  const clock = sessionClock(session, Date.now());
  return [
    session.isRunning ? clock : `${PAUSE_SIGN} ${clock}`,
    { fontType: "monospacedDigit" },
  ];
}

function sessionMenuItems(
  session: ExecutionSession,
  { openPage, showWindow, sendCommand }: TrayActions,
): MenuItemConstructorOptions[] {
  return [
    { label: menuLabel(session.title), enabled: false },
    { label: menuLabel(session.details), enabled: false },
    { type: "separator" },
    { label: "Time counts for", enabled: false },
    ...session.tasks.map((task): MenuItemConstructorOptions => ({
      label: menuLabel(task.label),
      type: "checkbox",
      checked: task.isCounting,
      enabled: !task.isFinished,
      click: () =>
        sendCommand({
          type: "setCounting",
          taskId: task.id,
          counting: !task.isCounting,
        }),
    })),
    { type: "separator" },
    session.isRunning
      ? { label: "Pause", click: () => sendCommand({ type: "pause" }) }
      : { label: "Resume", click: () => sendCommand({ type: "resume" }) },
    { label: "Open session", click: () => openPage("/execution/session") },
    {
      label: "Focus mode",
      click: () => openPage("/execution/session?view=focus"),
    },
    { type: "separator" },
    {
      label: "Finish session",
      enabled: !session.isFinishing,
      click: () => {
        // The summary of the finished session opens in the window.
        showWindow();
        sendCommand({ type: "finish" });
      },
    },
    { type: "separator" },
  ];
}

/** A single "&" in a menu label marks a mnemonic and is not shown. */
function menuLabel(text: string): string {
  const shown =
    text.length > MAX_LABEL_LENGTH
      ? `${text.slice(0, MAX_LABEL_LENGTH - 1)}…`
      : text;
  return shown.replaceAll("&", "&&");
}

const MAX_LABEL_LENGTH = 60;
/** The variation selector keeps macOS from drawing it as an emoji. */
const PAUSE_SIGN = "\u23F8\uFE0E";

export type StatusTray = {
  showSession: (session: ExecutionSession | null) => void;
};

type TrayActions = {
  showWindow: () => void;
  openPage: (path: string) => void;
  sendCommand: (command: WebCommand) => void;
};
