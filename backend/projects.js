import { all, one, run, transaction } from './database.js'
import { fail, field } from './http.js'
import { makeProject } from './project-store.js'
import { changeReportKey } from './reports.js'

const stages = ['В планах', 'В работе', 'Вышло']

export function handleProjects({ path, method, body, user, json }) {
  if (path === '/api/projects' && method === 'GET')
    return json({
      email: user.email,
      projects: all(
        'SELECT p.*,m.role FROM projects p JOIN members m ON p.id=m.project WHERE m.user=? ORDER BY p.id',
        user.id
      ),
    })

  if (path === '/api/projects' && method === 'POST')
    return json({ id: transaction(() => makeProject(user.id, field(body.name, 80))) }, 201)

  const match = path.match(/^\/api\/projects\/(\d+)(?:\/(cards|members|report-key)(?:\/(\d+))?)?$/)
  if (!match) fail(404, 'Не найдено')

  const [, id, action, card] = match,
    member = one('SELECT role FROM members WHERE project=? AND user=?', id, user.id)
  if (!member) fail(404, 'Проект недоступен')

  if (!action && method === 'GET')
    return json({
      cards: all('SELECT * FROM cards WHERE project=? ORDER BY id', id),
      events: all(
        'SELECT e.detail,e.created,u.email FROM events e JOIN users u ON e.actor=u.id WHERE project=? ORDER BY e.id DESC LIMIT 30',
        id
      ),
    })

  if (method !== 'POST') fail(405, 'Метод недоступен')

  if (action === 'report-key' && !card) return changeReportKey({ body, id, member, user, json })

  transaction(() => {
    let detail

    if (action === 'members' && !card) {
      if (member.role !== 'owner') fail(403, 'Только владелец может добавлять участников')

      const email = field(body.email, 200).toLowerCase(),
        person = one('SELECT id FROM users WHERE email=?', email)

      if (!person) fail(404, 'Сначала участнику нужно зарегистрироваться')
      if (one('SELECT 1 FROM members WHERE project=? AND user=?', id, person.id)) fail(409, 'Уже в команде')

      run("INSERT INTO members VALUES(?,?,'editor')", id, person.id)
      detail = 'Добавлен участник ' + email
    } else if (action === 'cards' && !card) {
      const title = field(body.title, 120)
      run('INSERT INTO cards(project,title,stage) VALUES(?,?,0)', id, title)
      detail = 'Добавлена задача «' + title + '»'
    } else if (action === 'cards' && card) {
      if (!Number.isInteger(body.stage) || !stages[body.stage] || !Number.isInteger(body.version))
        fail(400, 'Неверный статус или версия')

      const item = one('SELECT title FROM cards WHERE project=? AND id=?', id, card)
      if (!item) fail(404, 'Задача недоступна')

      if (
        !run(
          'UPDATE cards SET stage=?,version=version+1 WHERE project=? AND id=? AND version=?',
          body.stage,
          id,
          card,
          body.version
        ).changes
      )
        fail(409, 'Задачу уже изменили. Доска обновлена.')

      detail = item.title + ' → ' + stages[body.stage]
    } else fail(404, 'Не найдено')

    run('INSERT INTO events(project,actor,detail) VALUES(?,?,?)', id, user.id, detail)
  })

  json({ ok: true })
}
