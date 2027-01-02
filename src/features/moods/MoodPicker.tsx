import { useEffect, useState } from 'react'
import { ApiError } from '../../api'
import { haptic } from '../../effects'
import { moodApi } from './api'
import { MoodFace } from './MoodFace'
import { moods, type Mood } from './moods'

/** Choosing the current mood again clears it. */
export function MoodPicker({ date, onUnauthorized }: { date: string; onUnauthorized: () => void }) {
  const [mood, setMood] = useState<Mood | null>(() => moodApi.keptRange(date, date)?.[0]?.mood ?? null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const load = () => void moodApi.range(date, date, controller.signal).then((result) => setMood(result.moods[0]?.mood ?? null)).catch((caught: unknown) => {
      // The journal next to it already reports a lost connection.
      if (!controller.signal.aborted && caught instanceof ApiError && caught.status === 401) onUnauthorized()
    })
    load()
    window.addEventListener('online', load)
    return () => { controller.abort(); window.removeEventListener('online', load) }
  }, [date, onUnauthorized])

  async function choose(next: Mood | null) {
    const previous = mood
    haptic()
    setMood(next)
    setSaving(true)
    setError('')
    try {
      await moodApi.set(date, next)
    } catch (caught) {
      setMood(previous)
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(caught instanceof ApiError && caught.kind === 'network' ? 'Cần có mạng để lưu tâm trạng.' : 'Chưa lưu được tâm trạng. Hãy thử lại.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="mood-picker">
    <span id={`mood-${date}`}>Tâm trạng</span>
    <div role="group" aria-labelledby={`mood-${date}`}>{moods.map((item) =>
      <button key={item.mood} type="button" disabled={saving} aria-pressed={item.mood === mood} onClick={() => void choose(item.mood === mood ? null : item.mood)}>
        <MoodFace mood={item.mood} /><small>{item.label}</small>
      </button>)}
    </div>
    {error && <p className="form-message error" role="alert">{error}</p>}
  </div>
}
