import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'

process.env.DB_PATH = ':memory:'
process.env.NODE_ENV = 'production'
delete process.env.LAUNCHPAD_SECURE_COOKIE
const { server } = await import('../backend/server.js')

test('Handles JSON content types and returns a consistent cookie lifecycle', async t => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))

  const base = 'http://127.0.0.1:' + server.address().port + '/api/'
  const post = (path, body, cookie = '') =>
    fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8', cookie },
      body: JSON.stringify(body),
    })

  const invalidBody = await post('demo', [])
  assert.equal(invalidBody.status, 400)
  assert.deepEqual(await invalidBody.json(), { error: 'Нужен JSON-объект' })

  const missingRoute = await fetch('http://127.0.0.1:' + server.address().port + '/outside')
  assert.equal(missingRoute.status, 404)
  assert.deepEqual(await missingRoute.json(), { error: 'Не найдено' })

  const demo = await post('demo', {})
  assert.equal(demo.status, 200)
  const session = demo.headers.get('set-cookie')

  assert.match(session, /HttpOnly/)
  assert.match(session, /SameSite=Strict/)
  assert.match(session, /Secure/)

  const cookie = session.split(';')[0]
  const logout = await post('logout', {}, cookie)

  assert.equal(logout.status, 200)
  assert.match(logout.headers.get('set-cookie'), /Secure/)
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/)
  assert.equal((await fetch(base + 'projects', { headers: { cookie } })).status, 401)
})
