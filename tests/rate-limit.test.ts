import assert from 'node:assert/strict'
import test from 'node:test'

import { HttpError } from '../backend/http.ts'
import { rateLimit, resetRateLimits } from '../backend/rate-limit.ts'

test('Allows a burst up to the limit and then answers 429', () => {
  resetRateLimits()

  for (let attempt = 0; attempt < 3; attempt += 1) rateLimit('client', 3, 60_000)

  assert.throws(
    () => rateLimit('client', 3, 60_000),
    (error: unknown) => error instanceof HttpError && error.status === 429
  )
})

test('Counts each client separately and forgets a client once the window passes', () => {
  resetRateLimits()

  rateLimit('first', 1, 60_000)
  rateLimit('second', 1, 60_000)
  assert.throws(() => rateLimit('first', 1, 60_000), HttpError)

  rateLimit('third', 1, 0)
  rateLimit('third', 1, 0)
})
