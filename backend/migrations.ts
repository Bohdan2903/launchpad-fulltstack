import type { DatabaseSync } from 'node:sqlite'

type Migration = { version: number; sql: string }

const migrations: Migration[] = [
  {
    version: 1,
    sql: `
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,password TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user INTEGER REFERENCES users,expires INTEGER);
CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS members(project INTEGER REFERENCES projects,user INTEGER REFERENCES users,role TEXT CHECK(role IN ('owner','editor')),PRIMARY KEY(project,user));
CREATE TABLE IF NOT EXISTS cards(id INTEGER PRIMARY KEY,project INTEGER REFERENCES projects,title TEXT,stage INTEGER CHECK(stage BETWEEN 0 AND 2),version INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,project INTEGER REFERENCES projects,actor INTEGER REFERENCES users,detail TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS report_keys(project INTEGER PRIMARY KEY REFERENCES projects, token TEXT UNIQUE NOT NULL);
CREATE INDEX IF NOT EXISTS cards_project ON cards(project);
CREATE INDEX IF NOT EXISTS events_project ON events(project,id);
    `,
  },
  {
    version: 2,
    sql: 'CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires);',
  },
]

const latest = migrations.at(-1)?.version ?? 0

export function migrate(db: DatabaseSync): void {
  db.exec('BEGIN IMMEDIATE')

  try {
    const { user_version: current } = db.prepare('PRAGMA user_version').get() as { user_version: number }

    if (current > latest) throw new Error('База создана более новой версией Launchpad')

    for (const { version, sql } of migrations) {
      if (version <= current) continue

      db.exec(sql)
      db.exec('PRAGMA user_version = ' + version)
    }

    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
