import { createHash, randomBytes } from 'node:crypto'

/** Tokens are stored hashed, so a database leak does not hand out live sessions or report keys. */
export const digest = (value: string): string => createHash('sha256').update(value).digest('hex')

export const createToken = (): string => randomBytes(32).toString('hex')

/** Matches the hex shape produced by `createToken`, used to reject junk before touching the database. */
export const tokenPattern = /^[a-f0-9]{64}$/
