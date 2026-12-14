import type { IncomingMessage, ServerResponse } from 'node:http'

export type SendJson = (data: unknown, status?: number) => void

export type RequestContext = {
  req: IncomingMessage
  res: ServerResponse
  method: string
  path: string
  body: Record<string, unknown>
  json: SendJson
}

export type SessionUser = { id: number; email: string }

export type Session = { user: SessionUser; token: string }

export type AuthedContext = RequestContext & Session
