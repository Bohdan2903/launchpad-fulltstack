import type { IncomingMessage, ServerResponse } from 'node:http'

export class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

export function fail(status: number, message: string): never {
  throw new HttpError(status, message)
}

export function field(value: unknown, maxLength: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    fail(400, 'Проверьте введённое значение')
  }

  return value.trim()
}

export function sendJson(res: ServerResponse, data: unknown, status = 200): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })

  res.end(JSON.stringify(data))
}

const bodyLimit = 8192

export async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const contentType = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase()
  if (contentType !== 'application/json') fail(415, 'Нужен JSON')

  const chunks: Buffer[] = []
  let size = 0

  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > bodyLimit) fail(413, 'Слишком большой запрос')
    chunks.push(chunk)
  }

  let body: unknown

  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    fail(400, 'Некорректный JSON')
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Нужен JSON-объект')

  return body as Record<string, unknown>
}
