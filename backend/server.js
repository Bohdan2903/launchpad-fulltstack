import { createServer } from 'node:http'

import { authenticate, handleSignIn, logOut } from './auth.js'
import { fail, HttpError, readJson, sendJson } from './http.js'
import { handleProjects } from './projects.js'
import { handleReport } from './reports.js'

export const server = createServer(async (req, res) => {
  const json = (data, status) => sendJson(res, data, status)

  try {
    const path = new URL(req.url, 'http://localhost').pathname
    const { method } = req

    if (!path.startsWith('/api/')) fail(404, 'Не найдено')

    const body = method === 'POST' ? await readJson(req) : {}
    const context = { req, res, method, path, body, json }

    if (await handleSignIn(context)) return
    if (handleReport(context)) return

    const session = authenticate(req)

    if (method === 'POST' && path === '/api/logout') {
      logOut({ ...context, ...session })
      return
    }

    handleProjects({ ...context, ...session })
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500

    if (status === 500) console.error(error)

    if (res.headersSent || res.destroyed) {
      if (!res.destroyed) res.destroy()
      return
    }

    json({ error: status === 500 ? 'Внутренняя ошибка сервера. Попробуйте позже.' : error.message }, status)
  }
})
