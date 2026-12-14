import test from 'node:test'
import assert from 'node:assert/strict'

process.env.DB_PATH = ':memory:'
const { server } = await import('./server.js')

test('Командный релиз, права, конкуренция и сессии', async t => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))

  const origin = 'http://127.0.0.1:' + server.address().port
  const call = (path, cookie = '', body) =>
    fetch(origin + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  const cookie = r => r.headers.get('set-cookie').split(';')[0]

  assert.equal((await call('projects')).status, 401)

  const credentials = { email: 'owner@example.com', password: 'example-pass' }
  const owner = cookie(await call('register', '', credentials))
  const editor = cookie(await call('register', '', { ...credentials, email: 'editor@example.com' }))
  const outsider = cookie(await call('demo', '', {}))

  const base = 'projects/' + (await (await call('projects', owner, { name: 'Test' })).json()).id

  assert.equal((await call(base, outsider)).status, 404)
  assert.equal((await call(base + '/members', owner, { email: 'editor@example.com' })).status, 200)
  assert.equal((await call(base + '/members', editor, { email: credentials.email })).status, 403)

  assert.equal((await call(base + '/cards', editor, { title: 'Проверка' })).status, 200)
  const card = (await (await call(base, owner)).json()).cards[0],
    path = base + '/cards/' + card.id

  assert.equal((await call(path, outsider, { stage: 2, version: 1 })).status, 404)
  assert.equal((await call(path, editor, { stage: 1, version: 1 })).status, 200)
  assert.equal((await call(path, owner, { stage: 2, version: 1 })).status, 409)

  const state = await (await call(base, owner)).json()
  assert.equal(state.cards[0].stage, 1)
  assert.equal(state.events.length, 3)

  const reportId = base.split('/').pop()
  const report = (key, id = reportId) =>
    fetch(origin + '/api/reports/' + id, {
      headers: { Authorization: 'Bearer ' + key },
    })
  const issue = () => call(base + '/report-key', owner, { action: 'issue' }).then(r => r.json())

  assert.equal((await call(base + '/report-key', editor, { action: 'issue' })).status, 403)

  const first = await issue()
  assert.deepEqual(await (await report(first.key)).json(), {
    project: Number(reportId),
    planned: 0,
    active: 1,
    released: 0,
  })
  assert.equal((await report(first.key, '999')).status, 403)

  const next = await issue()
  assert.equal((await report(first.key)).status, 401)
  assert.equal((await report(next.key)).status, 200)

  await call(base + '/report-key', owner, { action: 'revoke' })
  assert.equal((await report(next.key)).status, 401)

  assert.equal((await call('logout', owner, {})).status, 200)
  assert.equal((await call('projects', owner)).status, 401)
  assert.equal((await call('login', '', credentials)).status, 200)
})
