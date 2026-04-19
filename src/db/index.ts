import { Database } from "bun:sqlite";
import { config } from "../config.js";
import { initSchema } from "./schema.js";

let _db: Database | null = null;

export function getDb(): Database {
  if (!_db) {
    _db = new Database(config.databasePath, { create: true });
    _db.exec("PRAGMA journal_mode = WAL");
    initSchema(_db);
  }
  return _db;
}
