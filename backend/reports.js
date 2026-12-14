import { randomBytes } from 'node:crypto'

import { all, one, run, transaction } from './database.js'
import { fail } from './http.js'
import { digest } from './tokens.js'

export function handleReport({ path, method, req, json }) {
  const report = path.match(/^\/api\/reports\/(\d+)$/)

  if (!report || method !== 'GET') return false

  const bearer = req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if (!bearer) fail(401, 'Требуется Bearer-токен')
  const access = one('SELECT project FROM report_keys WHERE token=?', digest(bearer))
  if (!access) fail(401, 'Ключ недействителен')
  if (String(access.project) !== report[1]) fail(403, 'Ключ принадлежит другому проекту')

  const counts = [0, 0, 0]
  for (const row of all('SELECT stage,count(*) AS total FROM cards WHERE project=? GROUP BY stage', access.project))
    counts[row.stage] = row.total

  json({
    project: access.project,
    planned: counts[0],
    active: counts[1],
    released: counts[2],
  })
  return true
}

export function changeReportKey({ body, id, member, user, json }) {
  if (member.role !== 'owner') fail(403, 'Ключом управляет владелец')
  if (!['issue', 'revoke'].includes(body.action)) fail(400, 'Неизвестное действие')

  const key = body.action === 'issue' ? randomBytes(32).toString('hex') : null

  transaction(() => {
    run('DELETE FROM report_keys WHERE project=?', id)
    if (key) run('INSERT INTO report_keys(project,token) VALUES(?,?)', id, digest(key))

    run(
      'INSERT INTO events(project,actor,detail) VALUES(?,?,?)',
      id,
      user.id,
      key ? 'Выпущен ключ отчёта' : 'Отозван ключ отчёта'
    )
  })

  return json({ key })
}
