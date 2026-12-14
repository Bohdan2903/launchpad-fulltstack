import { randomBytes, randomUUID, scrypt as derive, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { IncomingMessage, ServerResponse } from 'node:http'

import { STARTER_CARDS } from '../shared/board.ts'
import type { RequestContext, SendJson, Session, SessionUser } from './context.ts'
import { one, run, transaction } from './database.ts'
import { fail, field } from './http.ts'
import { makeProject } from './project-store.ts'
import { clientKey, rateLimit } from './rate-limit.ts'
import { createToken, digest, tokenPattern } from './tokens.ts'

const scrypt = promisify(derive) as (password: string, salt: string, keylen: number) => Promise<Buffer>

const sessionLifetime = 7 * 86400
const keyLength = 64
const secure = process.env.NODE_ENV === 'production' || process.env.LAUNCHPAD_SECURE_COOKIE === '1' ? '; Secure' : ''
const cookieOptions = 'HttpOnly; SameSite=Strict; Path=/' + secure
const sessionCookie = /(?:^|;\s*)sid=([a-f0-9]{64})(?:;|$)/

const attemptLimit = Number(process.env.LAUNCHPAD_AUTH_LIMIT || 20)
const attemptWindowMs = 5 * 60 * 1000

const entryPoints = ['/api/demo', '/api/register', '/api/login'] as const

const isEntryPoint = (path: string): path is (typeof entryPoints)[number] =>
  (entryPoints as readonly string[]).includes(path)

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const key = await scrypt(password, salt, keyLength)

  return salt + '.' + key.toString('hex')
}

/**
 * Always derives a key, even for an unknown email, so a wrong address and a wrong password
 * cost the same time and cannot be told apart from the outside.
 */
async function verifyPassword(email: string, password: string): Promise<SessionUser> {
  const user = one<{ id: number; email: string; password: string | null }>(
    'SELECT id,email,password FROM users WHERE email=?',
    email
  )
  const [salt = 'missing', hex = ''] = user?.password?.split('.') ?? []
  const expected = Buffer.from(hex || '00'.repeat(keyLength), 'hex')
  const actual = await scrypt(password, salt, keyLength)

  if (!user || expected.length !== actual.length || !timingSafeEqual(actual, expected)) {
    fail(401, 'Проверьте email и пароль')
  }

  return { id: user.id, email: user.email }
}

function createAccount(email: string, passwordHash: string): SessionUser {
  return transaction(() => {
    if (one('SELECT id FROM users WHERE email=?', email)) fail(409, 'Email уже занят')

    const id = Number(run('INSERT INTO users(email,password) VALUES(?,?)', email, passwordHash).lastInsertRowid)
    const project = makeProject(id, 'Orbital Studio')

    STARTER_CARDS.forEach((title, index) => {
      run('INSERT INTO cards(project,title,stage) VALUES(?,?,?)', project, title, Math.floor(index / 2))
    })

    run('INSERT INTO events(project,actor,detail) VALUES(?,?,?)', project, id, 'Создан проект Orbital Studio')

    return { id, email }
  })
}

function startSession(user: SessionUser, res: ServerResponse): void {
  const token = createToken()
  const now = Date.now()

  transaction(() => {
    run('DELETE FROM sessions WHERE expires<=?', now)
    run('INSERT INTO sessions VALUES(?,?,?)', digest(token), user.id, now + sessionLifetime * 1000)
  })

  res.setHeader('Set-Cookie', 'sid=' + token + '; ' + cookieOptions + '; Max-Age=' + sessionLifetime)
}

export async function handleSignIn({ method, path, body, req, res, json }: RequestContext): Promise<boolean> {
  if (method !== 'POST' || !isEntryPoint(path)) return false

  rateLimit('auth:' + clientKey(req), attemptLimit, attemptWindowMs)

  const demo = path === '/api/demo'
  const email = demo ? randomUUID() + '@demo.local' : field(body.email, 200).toLowerCase()
  const password = demo ? randomUUID() : body.password

  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Проверьте email')
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    fail(400, 'Пароль должен содержать от 8 до 128 символов')
  }

  const user =
    path === '/api/login' ? await verifyPassword(email, password) : createAccount(email, await hashPassword(password))

  startSession(user, res)
  json({ ok: true })

  return true
}

export function authenticate(req: IncomingMessage): Session {
  const token = (req.headers.cookie || '').match(sessionCookie)?.[1]
  if (!token || !tokenPattern.test(token)) fail(401, 'Войдите в аккаунт')

  const user = one<SessionUser>(
    'SELECT u.id,u.email FROM sessions s JOIN users u ON u.id=s.user WHERE token=? AND expires>?',
    digest(token),
    Date.now()
  )
  if (!user) fail(401, 'Войдите в аккаунт')

  return { user, token }
}

type LogoutContext = { token: string; res: ServerResponse; json: SendJson }

export function logOut({ token, res, json }: LogoutContext): void {
  run('DELETE FROM sessions WHERE token=?', digest(token))
  res.setHeader('Set-Cookie', 'sid=; ' + cookieOptions + '; Max-Age=0')
  json({ ok: true })
}
