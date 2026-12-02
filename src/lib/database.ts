import { isTauri } from "@tauri-apps/api/core";
import Database from "@tauri-apps/plugin-sql";

const databaseUrl = "sqlite:store.db";
let databasePromise: Promise<Database> | undefined;

export function getDatabase(): Promise<Database> {
  if (!isTauri()) {
    return Promise.reject(new Error("SQLite is only available in the desktop app."));
  }

  if (!databasePromise) {
    databasePromise = Database.load(databaseUrl).catch((error: unknown) => {
      databasePromise = undefined;
      throw error;
    });
  }

  return databasePromise;
}
