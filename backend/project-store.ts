import { run } from './database.ts'

export function makeProject(user: number, name: string): number {
  const id = Number(run('INSERT INTO projects(name) VALUES(?)', name).lastInsertRowid)
  run("INSERT INTO members VALUES(?,?,'owner')", id, user)

  return id
}
