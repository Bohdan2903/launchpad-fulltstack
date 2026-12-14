import { run } from './database.js'

export function makeProject(user, name) {
  const id = Number(run('INSERT INTO projects(name) VALUES(?)', name).lastInsertRowid)
  run("INSERT INTO members VALUES(?,?,'owner')", id, user)

  return id
}
