/// <reference types="vite/client" />

import type { PulseAIDesktopApi } from "../electron/preload";

declare global {
  interface Window {
    pulseAI: PulseAIDesktopApi;
  }
}
