import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js';
import { drizzle } from 'drizzle-orm/sql-js';
import { app } from 'electron';
import path from 'path';
import fs from 'fs';
import * as schema from './schema';

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

let db: DrizzleDb;
let sqliteDb: SqlJsDatabase;
let dbFilePath: string;

export async function initDb(): Promise<DrizzleDb> {
  const dbDir = path.join(app.getAppPath(), 'data');
  fs.mkdirSync(dbDir, { recursive: true });
  dbFilePath = path.join(dbDir, 'gclicker.db');

  const SQL = await initSqlJs({
    // Point to the wasm binary bundled with sql.js
    locateFile: (file: string) =>
      path.join(app.getAppPath(), 'node_modules', 'sql.js', 'dist', file),
  });

  if (fs.existsSync(dbFilePath)) {
    const fileBuffer = fs.readFileSync(dbFilePath);
    sqliteDb = new SQL.Database(fileBuffer);
  } else {
    sqliteDb = new SQL.Database();
  }

  // Bootstrap schema
  sqliteDb.run(`
    CREATE TABLE IF NOT EXISTS projects (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      is_active  INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS nodes (
      id          TEXT PRIMARY KEY,
      project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      type        TEXT NOT NULL CHECK(type IN ('TRIGGER','ACTION','CONDITION')),
      config_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE TABLE IF NOT EXISTS assets (
      id         TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      file_path  TEXT NOT NULL
    );
  `);

  // Migrate: add columns added after initial schema creation
  try { sqliteDb.run(`ALTER TABLE projects ADD COLUMN flow_edges_json TEXT NOT NULL DEFAULT '[]'`); } catch {}

  persist(); // initial save to create the file

  db = drizzle(sqliteDb, { schema });
  return db;
}

/** Flush the in-memory database to disk. Call after every write. */
export function persist(): void {
  if (!sqliteDb || !dbFilePath) return;
  const data = sqliteDb.export();
  fs.writeFileSync(dbFilePath, Buffer.from(data));
}

export function getDb(): DrizzleDb {
  if (!db) throw new Error('Database not initialized. Await initDb() first.');
  return db;
}
