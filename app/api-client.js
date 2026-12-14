class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function request(path, data, signal) {
  const options = { signal, cache: 'no-store' }

  if (data !== undefined) {
    options.method = 'POST'
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(data)
  }

  let response

  try {
    response = await fetch('/api/' + path, options)
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error('Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.', {
      cause: error,
    })
  }

  const isJson = response.headers.get('content-type')?.includes('application/json')
  let result = null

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
    const message = typeof result?.error === 'string' ? result.error : 'Сервер временно недоступен.'
    throw new ApiError(message, response.status)
  }

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new Error('Сервер вернул некорректный ответ.')
  }

  return result
}
