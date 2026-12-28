import type { IpcMainEvent, WebContents } from "electron";

import {
  parseExecutionSession,
  type ExecutionSession,
} from "./execution-session";

/** Hears the running session from the web page and sends it commands. */
export function connectWebPage(
  contents: WebContents,
  webOrigin: string,
  onSession: (session: ExecutionSession | null) => void,
): WebPage {
  let listening = false;
  const setListening = (next: boolean) => {
    listening = next;
    if (!next) onSession(null);
  };
  const isWebPage = (event: IpcMainEvent) =>
    event.senderFrame === contents.mainFrame &&
    event.senderFrame?.origin === webOrigin;

  contents.ipc.on("todex:listening", (event, next: unknown) => {
    if (isWebPage(event)) setListening(next === true);
  });
  contents.ipc.on("todex:session", (event, session: unknown) => {
    if (isWebPage(event) && listening)
      onSession(parseExecutionSession(session));
  });
  contents.on("did-navigate", () => setListening(false));
  contents.on("render-process-gone", () => setListening(false));
  contents.on("destroyed", () => setListening(false));

  return {
    send: (command) => {
      if (!listening || contents.isDestroyed()) return false;
      contents.send("todex:command", command);
      return true;
    },
  };
}

export type WebPage = {
  /** False when no page is there to take the command. */
  send: (command: WebCommand) => boolean;
};

export type WebCommand =
  | { type: "pause" | "resume" | "finish" }
  | { type: "setCounting"; taskId: string; counting: boolean }
  | { type: "open"; path: string };
