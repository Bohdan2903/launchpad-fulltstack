export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

export function fail(status, message) {
  throw new HttpError(status, message)
}

export function field(value, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    fail(400, 'Проверьте введённое значение')
  }

  return value.trim()
}

export function sendJson(res, data, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })

  res.end(JSON.stringify(data))
}

export async function readJson(req) {
  const contentType = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (contentType !== 'application/json') fail(415, 'Нужен JSON')

  const limit = 8192
  const chunks = []
  let size = 0

  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > limit) fail(413, 'Слишком большой запрос')
    chunks.push(chunk)
  }

  let body

  try {
    body = JSON.parse(Buffer.concat(chunks))
  } catch {
    fail(400, 'Некорректный JSON')
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Нужен JSON-объект')

  return body
}
