import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "@/app/App";
import { Avatar } from "@/features/avatar/Avatar";
import { DashboardApp } from "@/dashboard/DashboardApp";
import "@/styles/globals.css";

const mode = new URLSearchParams(window.location.search).get("mode");

// window.pulseAI is injected by Electron's contextBridge.
// If it's absent we're in a regular browser → show the HR Dashboard.
const isElectron = typeof window !== "undefined" && !!window.pulseAI;

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {mode === "avatar" && isElectron ? (
      <Avatar />
    ) : mode === "panel" || isElectron ? (
      <App />
    ) : (
      <DashboardApp />
    )}
  </React.StrictMode>
);
