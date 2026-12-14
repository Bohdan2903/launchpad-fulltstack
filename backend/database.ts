import { mkdirSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue, type SQLOutputValue, type StatementResultingChanges } from 'node:sqlite'

import { migrate } from './migrations.ts'

const databasePath = process.env.DB_PATH || new URL('../data/launch.db', import.meta.url)

if (!process.env.DB_PATH) mkdirSync(new URL('../data/', import.meta.url), { recursive: true })

const db = new DatabaseSync(databasePath)
db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;')
migrate(db)

export type Row = Record<string, SQLOutputValue>

export const run = (sql: string, ...args: SQLInputValue[]): StatementResultingChanges => db.prepare(sql).run(...args)

export const one = <T extends Row>(sql: string, ...args: SQLInputValue[]): T | undefined =>
  db.prepare(sql).get(...args) as T | undefined

export const all = <T extends Row>(sql: string, ...args: SQLInputValue[]): T[] => db.prepare(sql).all(...args) as T[]

let depth = 0

/**
 * Runs `fn` inside a transaction. Nested calls reuse the outer transaction through a
 * savepoint, so a helper that needs atomicity can be reused from a larger operation.
 */
export function transaction<T>(fn: () => T): T {
  const savepoint = 'sp' + depth
  const [begin, commit, rollback] =
    depth === 0
      ? ['BEGIN', 'COMMIT', 'ROLLBACK']
      : [`SAVEPOINT ${savepoint}`, `RELEASE ${savepoint}`, `ROLLBACK TO ${savepoint}; RELEASE ${savepoint}`]

  db.exec(begin)
  depth += 1

  try {
    const result = fn()
    db.exec(commit)
    return result
  } catch (error) {
    db.exec(rollback)
    throw error
  } finally {
    depth -= 1
  }
}

export function closeDatabase(): void {
  if (db.isOpen) db.close()
}
