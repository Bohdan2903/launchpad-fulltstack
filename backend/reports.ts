import type { ReportResponse } from '../shared/api.ts'
import type { Role, Stage } from '../shared/board.ts'
import type { RequestContext, SessionUser } from './context.ts'
import { all, one, run, transaction } from './database.ts'
import { fail } from './http.ts'
import { createToken, digest } from './tokens.ts'

const route = /^\/api\/reports\/(\d+)$/
const bearer = /^Bearer ([a-f0-9]{64})$/

export function handleReport({ path, method, req, json }: RequestContext): boolean {
  const report = path.match(route)

  if (!report || method !== 'GET') return false

  const key = req.headers.authorization?.match(bearer)?.[1]
  if (!key) fail(401, 'Требуется Bearer-токен')

  const access = one<{ project: number }>('SELECT project FROM report_keys WHERE token=?', digest(key))
  if (!access) fail(401, 'Ключ недействителен')
  if (access.project !== Number(report[1])) fail(403, 'Ключ принадлежит другому проекту')

  const counts: [number, number, number] = [0, 0, 0]

  for (const row of all<{ stage: Stage; total: number }>(
    'SELECT stage,count(*) AS total FROM cards WHERE project=? GROUP BY stage',
    access.project
  )) {
    counts[row.stage] = row.total
  }

  const response: ReportResponse = {
    project: access.project,
    planned: counts[0],
    active: counts[1],
    released: counts[2],
  }

  json(response)

  return true
}

type ReportKeyContext = {
  body: Record<string, unknown>
  project: number
  member: { role: Role }
  user: SessionUser
  json: RequestContext['json']
}

export function changeReportKey({ body, project, member, user, json }: ReportKeyContext): void {
  if (member.role !== 'owner') fail(403, 'Ключом управляет владелец')
  if (body.action !== 'issue' && body.action !== 'revoke') fail(400, 'Неизвестное действие')

  const key = body.action === 'issue' ? createToken() : null

  transaction(() => {
    run('DELETE FROM report_keys WHERE project=?', project)
    if (key) run('INSERT INTO report_keys(project,token) VALUES(?,?)', project, digest(key))

    run(
      'INSERT INTO events(project,actor,detail) VALUES(?,?,?)',
      project,
      user.id,
      key ? 'Выпущен ключ отчёта' : 'Отозван ключ отчёта'
    )
  })

  json({ key })
}
