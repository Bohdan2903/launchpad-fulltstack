import { isStage, stageName } from '../shared/board.ts'
import type { Card, Event, Project } from '../shared/api.ts'
import type { AuthedContext } from './context.ts'
import { all, one, run, transaction } from './database.ts'
import { fail, field } from './http.ts'
import { makeProject } from './project-store.ts'
import { changeReportKey } from './reports.ts'

type Membership = { role: Project['role'] }
type Body = Record<string, unknown>

const route = /^\/api\/projects\/(\d+)(?:\/(cards|members|report-key)(?:\/(\d+))?)?$/

function listProjects(user: AuthedContext['user']) {
  return {
    email: user.email,
    projects: all<Project>(
      'SELECT p.*,m.role FROM projects p JOIN members m ON p.id=m.project WHERE m.user=? ORDER BY p.id',
      user.id
    ),
  }
}

function readBoard(project: number) {
  return {
    cards: all<Card>('SELECT * FROM cards WHERE project=? ORDER BY id', project),
    events: all<Event>(
      'SELECT e.id,e.detail,e.created,u.email FROM events e JOIN users u ON e.actor=u.id WHERE project=? ORDER BY e.id DESC LIMIT 30',
      project
    ),
  }
}

function addMember(project: number, body: Body, member: Membership): string {
  if (member.role !== 'owner') fail(403, 'Только владелец может добавлять участников')

  const email = field(body.email, 200).toLowerCase()
  const person = one<{ id: number }>('SELECT id FROM users WHERE email=?', email)

  if (!person) fail(404, 'Сначала участнику нужно зарегистрироваться')
  if (one('SELECT 1 FROM members WHERE project=? AND user=?', project, person.id)) fail(409, 'Уже в команде')

  run("INSERT INTO members VALUES(?,?,'editor')", project, person.id)

  return 'Добавлен участник ' + email
}

function addCard(project: number, body: Body): string {
  const title = field(body.title, 120)
  run('INSERT INTO cards(project,title,stage) VALUES(?,?,0)', project, title)

  return 'Добавлена задача «' + title + '»'
}

/** Moving a card carries the version the client saw, so two people cannot overwrite each other. */
function moveCard(project: number, card: number, body: Body): string {
  const { stage, version } = body

  if (!isStage(stage) || typeof version !== 'number' || !Number.isInteger(version)) {
    fail(400, 'Неверный статус или версия')
  }

  const item = one<{ title: string }>('SELECT title FROM cards WHERE project=? AND id=?', project, card)
  if (!item) fail(404, 'Задача недоступна')

  const moved = run(
    'UPDATE cards SET stage=?,version=version+1 WHERE project=? AND id=? AND version=?',
    stage,
    project,
    card,
    version
  ).changes

  if (!moved) fail(409, 'Задачу уже изменили. Доска обновлена.')

  return item.title + ' → ' + stageName(stage)
}

export function handleProjects({ path, method, body, user, json }: AuthedContext): void {
  if (path === '/api/projects' && method === 'GET') return json(listProjects(user))
  if (path === '/api/projects' && method === 'POST') {
    return json({ id: transaction(() => makeProject(user.id, field(body.name, 80))) }, 201)
  }

  const match = path.match(route)
  if (!match) fail(404, 'Не найдено')

  const project = Number(match[1])
  const action = match[2]
  const card = match[3] ? Number(match[3]) : undefined
  const member = one<Membership>('SELECT role FROM members WHERE project=? AND user=?', project, user.id)

  if (!member) fail(404, 'Проект недоступен')
  if (!action && method === 'GET') return json(readBoard(project))
  if (method !== 'POST') fail(405, 'Метод недоступен')
  if (action === 'report-key' && !card) return changeReportKey({ body, project, member, user, json })

  transaction(() => {
    let detail: string

    if (action === 'members' && !card) detail = addMember(project, body, member)
    else if (action === 'cards' && !card) detail = addCard(project, body)
    else if (action === 'cards' && card) detail = moveCard(project, card, body)
    else fail(404, 'Не найдено')

    run('INSERT INTO events(project,actor,detail) VALUES(?,?,?)', project, user.id, detail)
  })

  json({ ok: true })
}
