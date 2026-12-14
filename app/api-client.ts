export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * Sends a request to the API on the same origin the page was served from, and narrows every
 * failure into a message the interface can show as-is.
 */
export async function request<T>(path: string, data?: unknown, signal?: AbortSignal): Promise<T> {
  const options: RequestInit = { signal, cache: 'no-store' }

  if (data !== undefined) {
    options.method = 'POST'
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(data)
  }

  let response: Response

  try {
    response = await fetch('/api/' + path, options)
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error
    throw new Error('Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.', { cause: error })
  }

  const isJson = response.headers.get('content-type')?.includes('application/json')
  let result: unknown = null

  if (isJson) {
    try {
      result = await response.json()
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      if (response.ok) throw new Error('Сервер вернул некорректный ответ.', { cause: error })
    }
  } else if (response.ok) {
    throw new Error('Сервер вернул ответ в неподдерживаемом формате.')
  }

  if (!response.ok) {
    const message =
      typeof (result as { error?: unknown })?.error === 'string'
        ? (result as { error: string }).error
        : 'Сервер временно недоступен.'

    throw new ApiError(message, response.status)
  }

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new Error('Сервер вернул некорректный ответ.')
  }

  return result as T
}
