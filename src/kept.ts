import { isNativeApp } from './native/platform'
import { lastUser } from './native/lastUser'

// What the server answered last, so a screen opens with it at once and refreshes behind it.
// In a browser this lives only as long as the page: the computer may be shared.
// The phone app also keeps it in IndexedDB, for the time the server needs to wake up.
const KEEP_PATHS = /^\/api\/(tasks(\?|\/summar)|moments|moods\?|stickers\?|journals\/[\d-]+$|journey\/(year|month|days|memories)|profile$)/
const DATABASE = 'daytrail-kept'
const MAX_AGE_MS = 30 * 24 * 60 * 60_000
const LIMITS = { answers: 150, images: 400 }
const OPEN_TIMEOUT_MS = 600

type Store = keyof typeof LIMITS
type KeptAnswer = { at: number; body: unknown }
type KeptImage = { at: number; bytes: ArrayBuffer; type: string }

const answers = new Map<string, unknown>()
let period = 0
let database: Promise<IDBDatabase> | undefined

function result<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB'))
  })
}

function open() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => {
      for (const name of Object.keys(LIMITS)) request.result.createObjectStore(name).createIndex('at', 'at')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB'))
  })
  return database
}

async function store(name: Store, mode: IDBTransactionMode) {
  return (await open()).transaction(name, mode).objectStore(name)
}

// Nothing here is the only copy, so the app simply works without it when the phone refuses.
const quietly = () => undefined

async function prune(name: Store) {
  const kept = await store(name, 'readwrite')
  let surplus = await result(kept.count()) - LIMITS[name]
  const oldest = kept.index('at').openCursor()
  oldest.onsuccess = () => {
    const cursor = oldest.result
    if (!cursor || (surplus <= 0 && (cursor.value as { at: number }).at > Date.now() - MAX_AGE_MS)) return
    surplus -= 1
    cursor.delete()
    cursor.continue()
  }
}

async function readAnswers() {
  await prune('answers')
  const kept = await store('answers', 'readonly')
  const [paths, values] = await Promise.all([result(kept.getAllKeys()), result(kept.getAll() as IDBRequest<KeptAnswer[]>)])
  // A newer answer may already be here when the phone was slow to open its storage.
  paths.forEach((path, index) => { if (!answers.has(String(path))) answers.set(String(path), values[index].body) })
}

/** Call once before the first screen is drawn. */
export async function loadKept() {
  if (!isNativeApp) return
  if (!lastUser()) {
    forgetKept()
    return
  }
  const started = period
  const reading = readAnswers().then(() => { if (started !== period) answers.clear() }).catch(quietly)
  await Promise.race([reading, new Promise((resolve) => setTimeout(resolve, OPEN_TIMEOUT_MS))])
  void reading.then(() => prune('images')).catch(quietly)
}

/** A sign-in period: answers that arrive after it ended must not be kept. */
export const keptPeriod = () => period

export function keepAnswer(path: string, body: unknown, from = period) {
  if (from !== period || !KEEP_PATHS.test(path)) return
  answers.delete(path)
  answers.set(path, body)
  const [oldest] = answers.keys()
  if (answers.size > LIMITS.answers) answers.delete(oldest)
  if (isNativeApp) void store('answers', 'readwrite').then((kept) => { if (from === period) kept.put({ at: Date.now(), body } satisfies KeptAnswer, path) }).catch(quietly)
}

export function keptAnswer<T>(path: string) {
  return answers.get(path) as T | undefined
}

export const hasKeptAnswers = () => answers.size > 0

export async function keepImage(path: string, image: Blob, from: number) {
  if (!isNativeApp) return
  try {
    const bytes = await image.arrayBuffer()
    const kept = await store('images', 'readwrite')
    if (from === period) kept.put({ at: Date.now(), bytes, type: image.type } satisfies KeptImage, path)
  } catch { /* It is downloaded again next time. */ }
}

export async function keptImage(path: string) {
  if (!isNativeApp) return undefined
  try {
    const image = await result((await store('images', 'readonly')).get(path) as IDBRequest<KeptImage | undefined>)
    return image && new Blob([image.bytes], { type: image.type })
  } catch {
    return undefined
  }
}

export function dropKeptImage(path: string) {
  if (isNativeApp) void store('images', 'readwrite').then((kept) => { kept.delete(path) }).catch(quietly)
}

/** Everything goes when the session ends. */
export function forgetKept() {
  period += 1
  answers.clear()
  if (!isNativeApp) return
  for (const name of Object.keys(LIMITS) as Store[]) void store(name, 'readwrite').then((kept) => { kept.clear() }).catch(quietly)
}
