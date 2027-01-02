import { ApiError } from '../../api'
import { keptPeriod } from '../../kept'
import { isNativeApp } from '../../native/platform'
import { mediaApi } from '../media/api'
import { rememberImage } from '../media/images'
import { photoToSend } from '../media/shrink'
import { momentErrorMessage } from './api'

// Moments the person already saved and that are still on their way to the server. The phone app
// keeps them in IndexedDB, so closing it loses nothing; a browser may be shared, so there they
// live only as long as the page, which warns before it is closed.
const DATABASE = 'daytrail-outbox'
const STORE = 'moments'
const SEND_TIMEOUT_MS = 5 * 60_000
const RETRY_MS = [5_000, 15_000, 30_000, 60_000]
/** A sent moment stays until the lists that show it have been read again. */
const SETTLE_MS = 10_000

type Parts = { caption: string; clip?: File; date: string; file: File; id: string; owner: string; thumbnail?: Blob }
export type WaitingMoment = Parts & {
  addedAt: number
  /** Why the server will not take it; it is not sent again by itself. */
  failure?: string
  /** The id on the server, once it is there. */
  savedId?: string
  url: string
}
type StoredFile = { bytes: ArrayBuffer; name: string; type: string }
type Stored = { addedAt: number; caption: string; clip?: StoredFile; date: string; failure?: string; file: StoredFile; id: string; owner: string; thumbnail?: StoredFile }
type Listener = { onFailed: () => void; onSaved: () => void; onUnauthorized: () => void }

let moments: WaitingMoment[] = []
const watchers = new Set<() => void>()
let active: { controller: AbortController; listener: Listener; owner: string } | undefined
let sending = false
let attempts = 0
let retryTimer: number | undefined

export const waitingMoments = () => moments
export function watchWaiting(watcher: () => void) {
  watchers.add(watcher)
  return () => void watchers.delete(watcher)
}

const isPending = (moment: WaitingMoment) => !moment.savedId
export const unsentMoments = (owner: string) => moments.filter((moment) => moment.owner === owner && isPending(moment)).length

function change(next: WaitingMoment[]) {
  for (const moment of moments) if (!next.some((item) => item.id === moment.id)) URL.revokeObjectURL(moment.url)
  moments = next
  watchers.forEach((watcher) => watcher())
}

const edit = (id: string, values: Partial<WaitingMoment>) => change(moments.map((moment) => moment.id === id ? { ...moment, ...values } : moment))
const remove = (id: string) => change(moments.filter((moment) => moment.id !== id))

let database: Promise<IDBDatabase> | undefined
function open() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => { database = undefined; reject(request.error ?? new Error('IndexedDB')) }
  })
  return database
}

/** Resolves only when the phone has really written it down. */
async function inStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const transaction = (await open()).transaction(STORE, mode)
  const request = action(transaction.objectStore(STORE))
  return new Promise<T>((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB'))
  })
}

const pack = async (file: Blob, name = ''): Promise<StoredFile> => ({ bytes: await file.arrayBuffer(), name, type: file.type })
const unpack = (stored: StoredFile) => new File([stored.bytes], stored.name, { type: stored.type })

async function write(moment: WaitingMoment) {
  if (!isNativeApp) return
  const { addedAt, caption, clip, date, failure, file, id, owner, thumbnail } = moment
  const stored: Stored = {
    addedAt, caption, date, failure, id, owner,
    clip: clip && await pack(clip, clip.name),
    file: await pack(file, file.name),
    thumbnail: thumbnail && await pack(thumbnail),
  }
  await inStore('readwrite', (store) => store.put(stored))
}

const erase = (id: string) => isNativeApp ? inStore('readwrite', (store) => store.delete(id)).catch(() => undefined) : Promise.resolve(undefined)

/**
 * Takes over a moment; from then on the person does not have to wait for it.
 * Rejects when the phone cannot keep it, so the caller still has it.
 */
export async function keepMoment(moment: { caption: string; clip?: File; date: string; file: File; id: string; owner: string }) {
  const { file, thumbnail } = await photoToSend(moment.file)
  const waiting: WaitingMoment = { ...moment, addedAt: Date.now(), file, thumbnail, url: '' }
  await write(waiting)
  waiting.url = URL.createObjectURL(thumbnail ?? file)
  change([...moments, waiting])
  attempts = 0
  void send()
}

/** The same problem would come back, so only the person can decide what happens next. */
function isFinal(error: unknown) {
  if (!(error instanceof ApiError) || error.kind === 'network' || !error.status) return false
  return error.status >= 400 && error.status < 500 && ![401, 408, 429].includes(error.status) && error.code !== 'UPLOAD_IN_PROGRESS'
}

async function send() {
  const current = active
  if (!current || sending) return
  window.clearTimeout(retryTimer)
  sending = true
  let interrupted = false
  try {
    for (;;) {
      const moment = moments.find((item) => item.owner === current.owner && isPending(item) && !item.failure)
      if (!moment || current !== active) return
      const period = keptPeriod()
      const controller = new AbortController()
      const stop = () => controller.abort()
      const limit = window.setTimeout(stop, SEND_TIMEOUT_MS)
      current.controller.signal.addEventListener('abort', stop)
      try {
        const { image } = await mediaApi.upload({ type: 'moment', date: moment.date }, moment.file, moment.id, moment.caption, controller.signal, moment.clip)
        attempts = 0
        // The pictures are already on this device, so the lists do not download them again.
        if (moment.thumbnail) {
          rememberImage(image.thumbnailUrl, moment.thumbnail, period)
          rememberImage(image.fullUrl, moment.file, period)
        }
        await erase(moment.id)
        edit(moment.id, { savedId: image.id })
        window.setTimeout(() => remove(moment.id), SETTLE_MS)
        if (current === active) current.listener.onSaved()
      } catch (error) {
        if (current !== active) return
        if (error instanceof ApiError && error.status === 401) return current.listener.onUnauthorized()
        if (!isFinal(error)) {
          interrupted = true
          return
        }
        const failure = momentErrorMessage(error, 'Máy chủ không nhận ảnh này.')
        edit(moment.id, { failure })
        await write({ ...moment, failure }).catch(() => undefined)
        current.listener.onFailed()
      } finally {
        window.clearTimeout(limit)
        current.controller.signal.removeEventListener('abort', stop)
      }
    }
  } finally {
    sending = false
    if (interrupted) {
      retryTimer = window.setTimeout(() => void send(), RETRY_MS[Math.min(attempts, RETRY_MS.length - 1)])
      attempts += 1
    } else if (active && active !== current) void send()
  }
}

/** Tries again at once, for example when the network or the app is back. */
export function sendMoments() {
  attempts = 0
  void send()
}

export function retryMoment(id: string) {
  edit(id, { failure: undefined })
  sendMoments()
}

export async function discardMoment(id: string) {
  await erase(id)
  remove(id)
}

/** A photo deleted right after it arrived must not stay visible as a waiting one. */
export function forgetSaved(imageId: string) {
  change(moments.filter((moment) => moment.savedId !== imageId))
}

/** Sends this account's moments until the returned function is called. */
export function startOutbox(owner: string, listener: Listener) {
  const mine = { controller: new AbortController(), listener, owner }
  active = mine
  void (async () => {
    if (isNativeApp) {
      const stored = await inStore('readonly', (store) => store.getAll() as IDBRequest<Stored[]>).catch(() => [])
      const added = stored.filter((item) => item.owner === owner && !moments.some((moment) => moment.id === item.id)).sort((left, right) => left.addedAt - right.addedAt).map((item) => {
        const file = unpack(item.file)
        const thumbnail = item.thumbnail && unpack(item.thumbnail)
        return { ...item, clip: item.clip && unpack(item.clip), file, thumbnail, url: URL.createObjectURL(thumbnail ?? file) }
      })
      if (added.length > 0) change([...added, ...moments])
    }
    void send()
  })()
  return () => {
    mine.controller.abort()
    window.clearTimeout(retryTimer)
    if (active === mine) active = undefined
  }
}
