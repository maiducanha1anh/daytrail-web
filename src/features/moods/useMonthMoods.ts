import { useEffect, useMemo, useState } from 'react'
import { ApiError } from '../../api'
import { moodApi } from './api'
import type { Mood } from './moods'

/** `month` is YYYY-MM. */
export function useMonthMoods(month: string, onUnauthorized: () => void) {
  const [loaded, setLoaded] = useState<{ byDate: Map<string, Mood>; month: string }>()
  const [year, number] = month.split('-').map(Number)
  const to = `${month}-${new Date(year, number, 0).getDate()}`
  const kept = useMemo(() => {
    const moods = moodApi.keptRange(`${month}-01`, to)
    return moods && new Map(moods.map((item) => [item.date, item.mood]))
  }, [month, to])
  useEffect(() => {
    const controller = new AbortController()
    moodApi.range(`${month}-01`, to, controller.signal)
      .then((result) => setLoaded({ byDate: new Map(result.moods.map((item) => [item.date, item.mood])), month }))
      .catch((error: unknown) => {
        // Moods are extra here; the calendar reports connection problems itself.
        if (!controller.signal.aborted && error instanceof ApiError && error.status === 401) onUnauthorized()
      })
    return () => controller.abort()
  }, [month, onUnauthorized, to])
  return loaded?.month === month ? loaded.byDate : kept
}
