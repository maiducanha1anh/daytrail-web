import { useEffect, useRef, useState } from 'react'
import { ApiError, apiRequest } from '../../api'
import { DialogFrame } from '../tasks/DialogFrame'
import { formatLocalDate } from '../tasks/date'

const MIN_LENGTH = 2
const TYPING_PAUSE_MS = 350

type SearchResult = {
  journals: { date: string; excerpt: string }[]
  tasks: { completed: boolean; date: string; excerpt: string | null; id: string; name: string; repeats: boolean; startTime: string }[]
}
type Found = { error: string; query: string } | { query: string; result: SearchResult }

const plain = (value: string) => Array.from(value.normalize('NFC').toLowerCase(), (character) => character.normalize('NFD').replace(/\p{M}/gu, '').replace('đ', 'd') || character).join('')

/** The text with each match marked, found the same way the server does. */
function Marked({ query, text }: { query: string; text: string }) {
  const value = text.normalize('NFC')
  const accented = plain(query) !== query.normalize('NFC').toLowerCase()
  const haystack = accented ? value.toLowerCase() : plain(value)
  const needle = accented ? query.normalize('NFC').toLowerCase() : plain(query)
  // A few letters change length in lower case; then show the text without marks.
  if (haystack.length !== value.length) return value
  const parts = []
  let from = 0
  for (let at = haystack.indexOf(needle); at >= 0; at = haystack.indexOf(needle, from)) {
    parts.push(value.slice(from, at), <mark key={at}>{value.slice(at, at + needle.length)}</mark>)
    from = at + needle.length
  }
  return <>{parts}{value.slice(from)}</>
}

export function SearchDialog({ onClose, onOpenDay, onUnauthorized }: { onClose: () => void; onOpenDay: (date: string) => void; onUnauthorized: () => void }) {
  const [text, setText] = useState('')
  const [found, setFound] = useState<Found>()
  const inputRef = useRef<HTMLInputElement>(null)
  const query = text.trim()
  const longEnough = query.length >= MIN_LENGTH

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => {
    if (!longEnough) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      apiRequest<SearchResult>(`/api/search?${new URLSearchParams({ q: query })}`, { signal: controller.signal })
        .then((result) => setFound({ query, result }))
        .catch((error: unknown) => {
          if (controller.signal.aborted) return
          if (error instanceof ApiError && error.status === 401) onUnauthorized()
          else setFound({ error: error instanceof ApiError && error.kind === 'network' ? 'Cần có mạng để tìm kiếm.' : 'Chưa tìm được. Hãy thử lại.', query })
        })
    }, TYPING_PAUSE_MS)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [longEnough, onUnauthorized, query])

  const current = longEnough && found?.query === query ? found : undefined
  const result = current && 'result' in current ? current.result : undefined
  const day = (date: string) => formatLocalDate(date, { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' })
  return <DialogFrame labelledBy="search-title" onClose={onClose} wide>
    <h2 id="search-title">Tìm kiếm</h2>
    <label className="field search-field"><span className="sr-only">Từ cần tìm</span>
      <input ref={inputRef} type="search" enterKeyHint="search" maxLength={100} placeholder="Tìm trong nhật ký và công việc" value={text} onChange={(event) => setText(event.target.value)} />
    </label>
    <div className="search-results" aria-live="polite" aria-busy={longEnough && !current}>
      {!longEnough && <p className="muted-copy">Gõ không dấu cũng tìm được.</p>}
      {longEnough && !current && <p className="muted-copy">Đang tìm…</p>}
      {current && 'error' in current && <p className="form-message error" role="alert">{current.error}</p>}
      {result && result.journals.length + result.tasks.length === 0 && <p className="muted-copy">Không tìm thấy “{query}”.</p>}
      {result && result.journals.length > 0 && <section><h3>Nhật ký</h3>{result.journals.map((journal) =>
        <button key={journal.date} type="button" onClick={() => onOpenDay(journal.date)}><small>{day(journal.date)}</small><span><Marked query={query} text={journal.excerpt} /></span></button>)}</section>}
      {result && result.tasks.length > 0 && <section><h3>Công việc</h3>{result.tasks.map((task) =>
        <button key={task.id} type="button" onClick={() => onOpenDay(task.date)}><small>{day(task.date)}, {task.startTime}{task.repeats ? ' · ↻ Lặp lại' : ''}{task.completed ? ' · Đã xong' : ''}</small><strong><Marked query={query} text={task.name} /></strong>{task.excerpt && <span><Marked query={query} text={task.excerpt} /></span>}</button>)}</section>}
    </div>
  </DialogFrame>
}
