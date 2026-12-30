import { createContext } from 'react'
import { ApiError } from '../../api'
import { isNativeApp } from '../../native/platform'
import { journalApi } from './api'
import type { Journal } from './types'

/** Whose journals the editor shows; what is kept on the device is kept per account. */
export const JournalOwnerContext = createContext('')

/** Text saved without a connection. `version` is the server's version it was written on. */
export type WaitingJournal = { content: string; version: number | null }

type Stored<T> = Record<string, Record<string, T>>

const WAITING_KEY = 'daytrail-waiting-journals'
const RECENT_KEY = 'daytrail-recent-journals'
const RECENT_DAYS = 14

function read<T>(key: string): Stored<T> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as Stored<T>
  } catch {
    return {}
  }
}

function change<T>(key: string, owner: string, edit: (days: Record<string, T>) => Record<string, T>) {
  try {
    const { [owner]: days = {}, ...others } = read<T>(key)
    const next = edit(days)
    localStorage.setItem(key, JSON.stringify(Object.keys(next).length > 0 ? { ...others, [owner]: next } : others))
    return true
  } catch {
    return false
  }
}

const without = <T>(days: Record<string, T>, date: string) => Object.fromEntries(Object.entries(days).filter(([day]) => day !== date))

export const waitingJournal = (owner: string, date: string) => read<WaitingJournal>(WAITING_KEY)[owner]?.[date]
export const waitingDates = (owner: string) => Object.keys(read<WaitingJournal>(WAITING_KEY)[owner] ?? {})
/** False when the device refuses to store it. */
export const keepWaiting = (owner: string, date: string, journal: WaitingJournal) => change<WaitingJournal>(WAITING_KEY, owner, (days) => ({ ...days, [date]: journal }))
export const dropWaiting = (owner: string, date: string) => change<WaitingJournal>(WAITING_KEY, owner, (days) => without(days, date))

/** The app also keeps the last journals it showed, to open them without a connection. A browser may be shared, so it does not. */
export function rememberJournal(owner: string, date: string, journal: Journal | null) {
  if (!isNativeApp) return
  change<Journal>(RECENT_KEY, owner, (days) => Object.fromEntries([
    ...Object.entries(without(days, date)),
    ...(journal ? [[date, journal] as const] : []),
  ].slice(-RECENT_DAYS)))
}
export const recentJournal = (owner: string, date: string): Journal | undefined => read<Journal>(RECENT_KEY)[owner]?.[date]
export const forgetRecentJournals = () => localStorage.removeItem(RECENT_KEY)

/** The request never got an answer from a working server, so trying again later makes sense. */
export function isUnreachable(error: unknown) {
  return error instanceof ApiError && (error.kind === 'network' || (error.status ?? 0) >= 500)
}

const openDates = new Set<string>()

/** An open editor sends its own day, so the two never send the same text twice. */
export function holdDate(date: string) {
  openDates.add(date)
  return () => void openDates.delete(date)
}

/** Sends what is waiting. Days that changed elsewhere stay, for the user to compare in the editor. */
async function send(owner: string) {
  const outcome = { conflicts: [] as string[], sent: 0 }
  for (const date of waitingDates(owner)) {
    const waiting = waitingJournal(owner, date)
    if (!waiting || openDates.has(date)) continue
    try {
      await journalApi.save(date, waiting.content, waiting.version)
    } catch (error) {
      const changed = error instanceof ApiError && (error.status === 409 || error.status === 404)
      if (!changed) return outcome
      // An earlier try may have arrived although its answer was lost.
      const latest = await journalApi.get(date).catch(() => undefined)
      if (!latest) return outcome
      if (latest.journal?.content !== waiting.content) {
        outcome.conflicts.push(date)
        continue
      }
    }
    // Keep anything written while this was on its way.
    if (waitingJournal(owner, date)?.content === waiting.content) dropWaiting(owner, date)
    outcome.sent += 1
  }
  return outcome
}

let sending: ReturnType<typeof send> | undefined
export function sendWaiting(owner: string) {
  sending ??= send(owner).finally(() => { sending = undefined })
  return sending
}
