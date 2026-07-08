import { contextBridge, ipcRenderer } from "electron";
import { IPC_CHANNELS } from "./ipc/channels";

const pulseAI = {
  hideWidget: () => ipcRenderer.invoke(IPC_CHANNELS.widget.hide),
  toggleWidget: () => ipcRenderer.invoke(IPC_CHANNELS.widget.toggle),
  quitApp: () => ipcRenderer.invoke(IPC_CHANNELS.widget.quit),
  moveAvatar: (delta: { x: number; y: number }) =>
    ipcRenderer.invoke(IPC_CHANNELS.widget.moveAvatar, delta),
  getUsername: () => ipcRenderer.invoke(IPC_CHANNELS.widget.getUsername),
  snoozeWidget: (hours: number) => ipcRenderer.invoke(IPC_CHANNELS.widget.snooze, hours)
};

contextBridge.exposeInMainWorld("pulseAI", pulseAI);

export type PulseAIDesktopApi = typeof pulseAI;
