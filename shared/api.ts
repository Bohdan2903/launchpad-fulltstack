import type { Role, Stage } from './board.ts'

export type Card = {
  id: number
  project: number
  title: string
  stage: Stage
  version: number
}

export type Event = {
  id: number
  detail: string
  created: string
  email: string
}

export type Project = {
  id: number
  name: string
  role: Role
}

/** `GET /api/projects` */
export type AccountResponse = {
  email: string
  projects: Project[]
}

/** `GET /api/projects/:id` */
export type BoardResponse = {
  cards: Card[]
  events: Event[]
}

/** `GET /api/reports/:id` */
export type ReportResponse = {
  project: number
  planned: number
  active: number
  released: number
}

/** `POST /api/projects/:id/report-key` */
export type ReportKeyResponse = { key: string | null }

export type CreatedResponse = { id: number }
export type OkResponse = { ok: true }
export type ErrorResponse = { error: string }
