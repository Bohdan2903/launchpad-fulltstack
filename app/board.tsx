'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'

import type { AccountResponse, BoardResponse, Card, Event, Project, ReportKeyResponse } from '../shared/api'
import { STAGES, STARTER_CARDS, type Stage } from '../shared/board'
import { ApiError, request } from './api-client'

type Field = { name: string; label: string; type: 'text' | 'email' | 'password' }

type DialogAction = {
  title: string
  fields: Field[]
  run: (data: Record<string, string>) => Promise<void>
}

type Workspace = AccountResponse & { project: Project | undefined; board: BoardResponse }

type Task = () => Promise<void>

const emailField: Field = { name: 'email', label: 'Email', type: 'email' }
const passwordField: Field = { name: 'password', label: 'Пароль (от 8 символов)', type: 'password' }

/** Shown before sign-in so the landing page is never an empty grid. */
const previewBoard: BoardResponse = {
  cards: STARTER_CARDS.map((title, index) => ({
    id: index + 1,
    project: 0,
    title,
    stage: Math.floor(index / 2) as Stage,
    version: 1,
  })),
  events: [],
}

function ActionDialog({ action, onClose }: { action: DialogAction; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (!element.open) element.showModal()

    return () => {
      if (element.open) element.close()
    }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    setPending(true)
    setError('')

    try {
      await action.run(data)
      onClose()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось выполнить действие.')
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
        {action.fields.map(({ name, label, type }) => (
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

type TaskColumnsProps = {
  cards: Card[]
  editable: boolean
  pending: boolean
  onMove: (card: Card, stage: Stage) => void
}

function TaskColumns({ cards, editable, pending, onMove }: TaskColumnsProps) {
  return (
    <div className="board">
      {STAGES.map((stage, index) => {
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
                    onChange={event => onMove(card, Number(event.target.value) as Stage)}
                  >
                    {STAGES.map((name, value) => (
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

function ReportPanel({ projectId, run }: { projectId: number; run: (task: Task) => void }) {
  const [output, setOutput] = useState('')

  function change(action: 'issue' | 'revoke') {
    run(async () => {
      const { key } = await request<ReportKeyResponse>('projects/' + projectId + '/report-key', { action })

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

function History({ events }: { events: Event[] }) {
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

async function loadWorkspace(preferredId?: number, signal?: AbortSignal): Promise<Workspace | null> {
  let account: AccountResponse

  try {
    account = await request<AccountResponse>('projects', undefined, signal)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }

  const project = account.projects.find(item => item.id === preferredId) ?? account.projects[0]
  const board = project
    ? await request<BoardResponse>('projects/' + project.id, undefined, signal)
    : { cards: [], events: [] }

  return { ...account, project, board }
}

const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback)

export default function Board() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [action, setAction] = useState<DialogAction | null>(null)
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
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setNotice(errorText(error, 'Не удалось загрузить доску.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [])

  async function sync(preferredId?: number) {
    setWorkspace(await loadWorkspace(preferredId))
  }

  function run(task: Task) {
    if (working.current) return
    working.current = true
    setPending(true)
    setNotice('')

    task()
      .catch((error: unknown) => setNotice(errorText(error, 'Не удалось выполнить действие.')))
      .finally(() => {
        working.current = false
        setPending(false)
      })
  }

  function auth(mode: 'login' | 'register') {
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
      fields: [{ name: 'name', label: 'Название', type: 'text' }],
      run: async data => {
        const { id } = await request<{ id: number }>('projects', data)
        await sync(id)
      },
    })
  }

  function addItem(resource: 'cards' | 'members', title: string, field: Field) {
    setAction({
      title,
      fields: [field],
      run: async data => {
        if (!project) return

        await request('projects/' + project.id + '/' + resource, data)
        await sync(project.id)
      },
    })
  }

  function move(card: Card, stage: Stage) {
    if (!project) return

    run(async () => {
      try {
        await request('projects/' + project.id + '/cards/' + card.id, { stage, version: card.version })
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) await sync(project.id)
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
                      addItem('members', 'Добавить в команду', {
                        name: 'email',
                        label: 'Email зарегистрированного участника',
                        type: 'email',
                      })
                    }
                  >
                    Добавить участника
                  </button>
                )}
                {project && (
                  <button
                    className="primary"
                    disabled={pending}
                    onClick={() =>
                      addItem('cards', 'Новая задача', { name: 'title', label: 'Название задачи', type: 'text' })
                    }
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
              cards={(workspace?.board ?? previewBoard).cards}
              editable={Boolean(project)}
              pending={pending}
              onMove={move}
            />
          )}
          {project?.role === 'owner' && <ReportPanel key={'report-' + project.id} projectId={project.id} run={run} />}
          {workspace && project && <History key={'history-' + project.id} events={workspace.board.events} />}
        </div>
        {action && <ActionDialog action={action} onClose={() => setAction(null)} />}
        <div id="notice" role="status">
          {notice}
        </div>
      </main>
    </>
  )
}
