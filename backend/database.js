import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'

import { migrate } from './migrations.js'

const databasePath = process.env.DB_PATH || new URL('../data/launch.db', import.meta.url)

if (!process.env.DB_PATH) mkdirSync(new URL('../data/', import.meta.url), { recursive: true })

const db = new DatabaseSync(databasePath)
db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;')
migrate(db)

export const run = (sql, ...args) => db.prepare(sql).run(...args)
export const one = (sql, ...args) => db.prepare(sql).get(...args)
export const all = (sql, ...args) => db.prepare(sql).all(...args)

export function transaction(fn) {
  db.exec('BEGIN')

  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
