import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'

process.env.DB_PATH = ':memory:'
Object.assign(process.env, { NODE_ENV: 'production' })
delete process.env.LAUNCHPAD_SECURE_COOKIE
const { server } = await import('../backend/server.ts')

test('Handles JSON content types and returns a consistent cookie lifecycle', async t => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))

  const address = server.address()
  assert.ok(address && typeof address === 'object')

  const origin = 'http://127.0.0.1:' + address.port
  const base = origin + '/api/'
  const post = (path: string, body: unknown, cookie = '') =>
    fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8', cookie },
      body: JSON.stringify(body),
    })

  const invalidBody = await post('demo', [])
  assert.equal(invalidBody.status, 400)
  assert.deepEqual(await invalidBody.json(), { error: 'Нужен JSON-объект' })

  const missingRoute = await fetch(origin + '/outside')
  assert.equal(missingRoute.status, 404)
  assert.deepEqual(await missingRoute.json(), { error: 'Не найдено' })
  assert.equal(missingRoute.headers.get('x-content-type-options'), 'nosniff')

  const wrongType = await fetch(base + 'demo', {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: '{}',
  })
  assert.equal(wrongType.status, 415)

  const demo = await post('demo', {})
  assert.equal(demo.status, 200)
  const session = demo.headers.get('set-cookie')
  assert.ok(session)

  assert.match(session, /HttpOnly/)
  assert.match(session, /SameSite=Strict/)
  assert.match(session, /Secure/)

  const cookie = session.split(';')[0] ?? ''
  const logout = await post('logout', {}, cookie)

  assert.equal(logout.status, 200)
  assert.match(logout.headers.get('set-cookie') ?? '', /Secure/)
  assert.match(logout.headers.get('set-cookie') ?? '', /Max-Age=0/)
  assert.equal((await fetch(base + 'projects', { headers: { cookie } })).status, 401)
})
