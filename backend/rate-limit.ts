import type { IncomingMessage } from 'node:http'

import { fail } from './http.ts'

type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

/**
 * The API listens on loopback behind the Next.js rewrite, so the socket address is always local.
 * The forwarded address is therefore the only usable client identity — and it is trustworthy only
 * because nothing but the local proxy can reach this socket.
 */
export function clientKey(req: IncomingMessage): string {
  const socketAddress = req.socket.remoteAddress ?? 'unknown'

  if (!loopback.has(socketAddress)) return socketAddress

  const forwarded = req.headers['x-forwarded-for']
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim()

  return first || socketAddress
}

export function rateLimit(key: string, limit: number, windowMs: number): void {
  const now = Date.now()

  for (const [name, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(name)
  }

  const bucket = buckets.get(key)

  if (!bucket) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return
  }

  bucket.count += 1
  if (bucket.count > limit) fail(429, 'Слишком много попыток. Попробуйте позже.')
}

/** Exposed for tests, which need a clean slate between scenarios. */
export function resetRateLimits(): void {
  buckets.clear()
}
