import React from "react";
import ReactDOM from "react-dom/client";
import { DashboardApp } from "./DashboardApp";
import "@/styles/globals.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <DashboardApp />
  </React.StrictMode>
);
