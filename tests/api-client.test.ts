import assert from 'node:assert/strict'
import test from 'node:test'

import { ApiError, request } from '../app/api-client.ts'

test('Shows a clear message when the server cannot be reached', async t => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('fetch failed')
  })

  await assert.rejects(request('projects'), {
    message: 'Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.',
  })
})

test('Preserves API error messages and status codes', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'Доступ запрещён' }, { status: 403 }))

  await assert.rejects(request('projects'), (error: unknown) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.message, 'Доступ запрещён')
    assert.equal(error.status, 403)
    return true
  })
})

test('Rejects malformed successful responses', async t => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('not json', { headers: { 'content-type': 'application/json' } })
  )

  await assert.rejects(request('projects'), { message: 'Сервер вернул некорректный ответ.' })
})
