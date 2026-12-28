import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";

// todex-web declares the other side of this contract in components/desktop-session.ts.
contextBridge.exposeInMainWorld("todexDesktop", {
  publishSession: (session: unknown) =>
    ipcRenderer.send("todex:session", session),
  onCommand: (listener: (command: unknown) => void) => {
    const handle = (_event: IpcRendererEvent, command: unknown) =>
      listener(command);
    ipcRenderer.on("todex:command", handle);
    ipcRenderer.send("todex:listening", true);
    return () => {
      ipcRenderer.off("todex:command", handle);
      ipcRenderer.send("todex:listening", false);
    };
  },
});
