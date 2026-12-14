import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'

import { migrate } from '../backend/migrations.ts'

const userVersion = (db: DatabaseSync) =>
  (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version

test('Migrates the old schema without changing existing rows', () => {
  const db = new DatabaseSync(':memory:')

  try {
    db.exec('CREATE TABLE projects(id INTEGER PRIMARY KEY, name TEXT NOT NULL)')
    db.prepare('INSERT INTO projects VALUES(?, ?)').run(42, 'Existing project')

    migrate(db)
    migrate(db)

    assert.equal(userVersion(db), 2)
    assert.equal(
      (db.prepare('SELECT name FROM projects WHERE id=42').get() as { name: string }).name,
      'Existing project'
    )
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name='sessions_expires'").get())
  } finally {
    db.close()
  }
})

test('Refuses to open a schema from a newer release', () => {
  const db = new DatabaseSync(':memory:')

  try {
    db.exec('PRAGMA user_version=999')
    assert.throws(() => migrate(db), /более новой/)
    assert.equal(userVersion(db), 999)
  } finally {
    db.close()
  }
})
