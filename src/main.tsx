import React from "react";
import ReactDOM from "react-dom/client";
import { isTauri } from "@tauri-apps/api/core";
import Database from "@tauri-apps/plugin-sql";
import App from "./App";
import "./styles.css";

if (isTauri()) {
  void Database.load("sqlite:store.db").catch((error: unknown) => {
    console.error("Failed to initialize the SQLite database:", error);
  });
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
