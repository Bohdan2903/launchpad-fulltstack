'use client'

import { useEffect, useRef, useState } from 'react'
import { request } from './api-client.js'

const stages = ['В планах', 'В работе', 'Вышло']
const sampleTitles = [
  'Мобильная навигация',
  'Поиск по команде',
  'Личный кабинет',
  'Дизайн-токены',
  'Тёмная тема',
  'Страница статуса',
]
const initialBoard = {
  cards: sampleTitles.map((title, index) => ({ id: index + 1, title, stage: Math.floor(index / 2) })),
  events: [],
}
const emailField = ['email', 'Email', 'email']
const passwordField = ['password', 'Пароль (от 8 символов)', 'password']

function ActionDialog({ action, onClose }) {
  const dialog = useRef(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const element = dialog.current
    if (!element.open) element.showModal()
    return () => {
      if (element.open) element.close()
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setPending(true)
    setError('')

    try {
      await action.run(data)
      onClose()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="action-title"
      onCancel={event => {
        event.preventDefault()
        if (!pending) onClose()
      }}
    >
      <form onSubmit={submit}>
        <h2 id="action-title">{action.title}</h2>
        {action.fields.map(([name, label, type]) => (
          <label key={name}>
            {label}
            <input name={name} type={type} required minLength={type === 'password' ? 8 : undefined} />
          </label>
        ))}
        <p id="errors" role="alert">
          {error}
        </p>
        <footer>
          <button type="button" disabled={pending} onClick={onClose}>
            Отмена
          </button>
          <button className="primary" disabled={pending}>
            Продолжить
          </button>
        </footer>
      </form>
    </dialog>
  )
}

function TaskColumns({ cards, editable, pending, onMove }) {
  return (
    <div className="board">
      {stages.map((stage, index) => {
        const group = cards.filter(card => card.stage === index)

        return (
          <section className="column" key={stage}>
            <h3>
              {stage.toUpperCase()}
              <span>{String(group.length).padStart(2, '0')}</span>
            </h3>
            {group.map(card => (
              <article key={card.id}>
                <small>ORB / {String(card.id).padStart(3, '0')}</small>
                <h4>{card.title}</h4>
                {editable && (
                  <select
                    aria-label={'Статус задачи ' + card.title}
                    disabled={pending}
                    value={card.stage}
                    onChange={event => onMove(card, Number(event.target.value))}
                  >
                    {stages.map((name, value) => (
                      <option key={name} value={value}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
              </article>
            ))}
            {!group.length && <p className="empty">Пока нет задач</p>}
          </section>
        )
      })}
    </div>
  )
}

function ReportPanel({ projectId, run }) {
  const [output, setOutput] = useState('')

  async function change(action) {
    await run(async () => {
      const { key } = await request('projects/' + projectId + '/report-key', { action })

      setOutput(
        key
          ? 'curl.exe -H "Authorization: Bearer ' +
              key +
              '" "' +
              window.location.origin +
              '/api/reports/' +
              projectId +
              '"'
          : 'Ключ отозван'
      )
    })
  }

  return (
    <details>
      <summary>Интеграция · HTTP-отчёт</summary>
      <p className="my-3 text-sm text-slate-300">
        Ключ даёт доступ только к сводке проекта. Новый ключ отзывает предыдущий.
      </p>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => change('issue')}>Выпустить ключ</button>
        <button onClick={() => change('revoke')}>Отозвать ключ</button>
      </div>
      {output && (
        <textarea
          className="mt-3 w-full rounded-lg bg-black/30 p-3 font-mono text-sm"
          readOnly
          rows={4}
          value={output}
          aria-label="Команда для запроса отчёта"
        />
      )}
    </details>
  )
}

function History({ events }) {
  return (
    <details>
      <summary>История изменений</summary>
      <ul>
        {events.map(({ detail, email, created }, index) => (
          <li key={index}>
            {detail} · {email} · {created} UTC
          </li>
        ))}
        {!events.length && <li>Изменений пока нет</li>}
      </ul>
    </details>
  )
}

async function loadWorkspace(preferredId, signal) {
  let account

  try {
    account = await request('projects', undefined, signal)
  } catch (error) {
    if (error.status === 401) return null
    throw error
  }

  const project = account.projects.find(item => item.id === preferredId) ?? account.projects[0]
  const board = project ? await request('projects/' + project.id, undefined, signal) : { cards: [], events: [] }

  return { ...account, project, board }
}

export default function Board() {
  const [workspace, setWorkspace] = useState(null)
  const [action, setAction] = useState(null)
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [loading, setLoading] = useState(true)
  const working = useRef(false)
  const project = workspace?.project

  useEffect(() => {
    const controller = new AbortController()

    loadWorkspace(undefined, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) setWorkspace(result)
      })
      .catch(error => {
        if (!controller.signal.aborted) setNotice(error.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [])

  async function sync(preferredId) {
    setWorkspace(await loadWorkspace(preferredId))
  }

  async function run(task) {
    if (working.current) return
    working.current = true
    setPending(true)
    setNotice('')

    try {
      await task()
    } catch (error) {
      setNotice(error.message)
    } finally {
      working.current = false
      setPending(false)
    }
  }

  function auth(mode) {
    setAction({
      title: mode === 'login' ? 'Вход' : 'Регистрация',
      fields: [emailField, passwordField],
      run: async data => {
        await request(mode, data)
        await sync()
      },
    })
  }

  function addProject() {
    setAction({
      title: 'Новый проект',
      fields: [['name', 'Название', 'text']],
      run: async data => {
        const { id } = await request('projects', data)
        await sync(id)
      },
    })
  }

  function addItem(resource, title, field) {
    setAction({
      title,
      fields: [field],
      run: async data => {
        await request('projects/' + project.id + '/' + resource, data)
        await sync(project.id)
      },
    })
  }

  function move(card, stage) {
    run(async () => {
      try {
        await request('projects/' + project.id + '/cards/' + card.id, { stage, version: card.version })
      } catch (error) {
        if (error.status === 409) await sync(project.id)
        throw error
      }

      await sync(project.id)
    })
  }

  return (
    <>
      <header>
        <b>
          <i>↗</i> Launchpad
        </b>
        <nav aria-label="Аккаунт">
          {workspace ? (
            <button
              disabled={pending}
              onClick={() =>
                run(async () => {
                  await request('logout', {})
                  await sync()
                })
              }
            >
              Выйти
            </button>
          ) : (
            <>
              <button disabled={loading || pending} onClick={() => auth('login')}>
                Войти
              </button>
              <button disabled={loading || pending} onClick={() => auth('register')}>
                Регистрация
              </button>
            </>
          )}
        </nav>
      </header>
      <main>
        <section className="hero">
          <div>
            <small>PRODUCT OPERATIONS</small>
            <h1>
              Центр релизов<span>.</span>
            </h1>
            <p>Планируйте задачи, следите за релизом и работайте с командой.</p>
          </div>
          <div className="orbit" aria-hidden="true">
            <i />
            <i />
            <i />
            <b>✦</b>
          </div>
        </section>
        <div id="workspace">
          <div className="tools">
            {workspace ? (
              <>
                {project && (
                  <select
                    aria-label="Проект"
                    value={project.id}
                    disabled={pending}
                    onChange={event => {
                      const nextId = Number(event.target.value)
                      run(() => sync(nextId))
                    }}
                  >
                    {workspace.projects.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                )}
                <button disabled={pending} onClick={addProject}>
                  + Проект
                </button>
                {project?.role === 'owner' && (
                  <button
                    disabled={pending}
                    onClick={() =>
                      addItem('members', 'Добавить в команду', [
                        'email',
                        'Email зарегистрированного участника',
                        'email',
                      ])
                    }
                  >
                    Добавить участника
                  </button>
                )}
                {project && (
                  <button
                    className="primary"
                    disabled={pending}
                    onClick={() => addItem('cards', 'Новая задача', ['title', 'Название задачи', 'text'])}
                  >
                    + Задача
                  </button>
                )}
              </>
            ) : (
              <>
                <h2>Orbital Studio</h2>
                <button
                  className="primary"
                  disabled={loading || pending}
                  onClick={() =>
                    run(async () => {
                      await request('demo', {})
                      await sync()
                    })
                  }
                >
                  Открыть личную демодоску ↗
                </button>
              </>
            )}
          </div>
          {workspace && !project ? (
            <p>Создайте первый проект, чтобы добавить задачи.</p>
          ) : (
            <TaskColumns
              cards={(workspace?.board ?? initialBoard).cards}
              editable={Boolean(project)}
              pending={pending}
              onMove={move}
            />
          )}
          {project?.role === 'owner' && <ReportPanel key={'report-' + project.id} projectId={project.id} run={run} />}
          {project && <History key={'history-' + project.id} events={workspace.board.events} />}
        </div>
        {action && <ActionDialog action={action} onClose={() => setAction(null)} />}
        <div id="notice" role="status">
          {notice}
        </div>
      </main>
    </>
  )
}
