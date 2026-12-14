import { randomBytes, randomUUID, scrypt as derive, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

import { one, run, transaction } from './database.js'
import { fail, field } from './http.js'
import { makeProject } from './project-store.js'
import { digest } from './tokens.js'

const scrypt = promisify(derive)
const sessionLifetime = 7 * 86400
const secure = process.env.NODE_ENV === 'production' || process.env.LAUNCHPAD_SECURE_COOKIE === '1' ? '; Secure' : ''
const cookieOptions = 'HttpOnly; SameSite=Strict; Path=/' + secure
const starterCards = [
  'Мобильная навигация',
  'Поиск по команде',
  'Личный кабинет',
  'Дизайн-токены',
  'Тёмная тема',
  'Страница статуса',
]

function createAccount(email, passwordHash) {
  return transaction(() => {
    if (one('SELECT id FROM users WHERE email=?', email)) fail(409, 'Email уже занят')

    const id = Number(run('INSERT INTO users(email,password) VALUES(?,?)', email, passwordHash).lastInsertRowid)
    const project = makeProject(id, 'Orbital Studio')

    starterCards.forEach((title, index) => {
      run('INSERT INTO cards(project,title,stage) VALUES(?,?,?)', project, title, Math.floor(index / 2))
    })

    run('INSERT INTO events(project,actor,detail) VALUES(?,?,?)', project, id, 'Создан проект Orbital Studio')

    return { id }
  })
}

async function verifyPassword(email, password) {
  const user = one('SELECT id,password FROM users WHERE email=?', email)
  const [salt, hex] = user?.password.split('.') ?? ['missing', '00'.repeat(64)]
  const expected = Buffer.from(hex ?? '', 'hex')
  const actual = await scrypt(password, salt, 64)

  if (expected.length !== actual.length || !timingSafeEqual(actual, expected) || !user) {
    fail(401, 'Проверьте email и пароль')
  }

  return user
}

export async function handleSignIn({ method, path, body, res, json }) {
  if (method !== 'POST' || !['/api/demo', '/api/register', '/api/login'].includes(path)) return false

  const demo = path === '/api/demo'
  const email = demo ? randomUUID() + '@demo.local' : field(body.email, 200).toLowerCase()
  const password = demo ? randomUUID() : body.password

  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Проверьте email')
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    fail(400, 'Пароль должен содержать от 8 до 128 символов')
  }

  let user

  if (path === '/api/login') {
    user = await verifyPassword(email, password)
  } else {
    const salt = randomBytes(16).toString('hex')
    const key = await scrypt(password, salt, 64)

    user = createAccount(email, salt + '.' + key.toString('hex'))
  }

  const token = randomBytes(32).toString('hex')
  const now = Date.now()

  transaction(() => {
    run('DELETE FROM sessions WHERE expires<=?', now)
    run('INSERT INTO sessions VALUES(?,?,?)', digest(token), user.id, now + sessionLifetime * 1000)
  })

  res.setHeader('Set-Cookie', 'sid=' + token + '; ' + cookieOptions + '; Max-Age=' + sessionLifetime)
  json({ ok: true })

  return true
}

export function authenticate(req) {
  const token = (req.headers.cookie || '').match(/(?:^|;\s*)sid=([a-f0-9]{64})(?:;|$)/)?.[1]
  if (!token) fail(401, 'Войдите в аккаунт')

  const user = one(
    'SELECT u.id,u.email FROM sessions s JOIN users u ON u.id=s.user WHERE token=? AND expires>?',
    digest(token),
    Date.now()
  )
  if (!user) fail(401, 'Войдите в аккаунт')

  return { user, token }
}

export function logOut({ token, res, json }) {
  run('DELETE FROM sessions WHERE token=?', digest(token))
  res.setHeader('Set-Cookie', 'sid=; ' + cookieOptions + '; Max-Age=0')
  json({ ok: true })
}
