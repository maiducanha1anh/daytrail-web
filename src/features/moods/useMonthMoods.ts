import { useEffect, useState } from 'react'
import { ApiError } from '../../api'
import { moodApi } from './api'
import type { Mood } from './moods'

/** `month` is YYYY-MM. */
export function useMonthMoods(month: string, onUnauthorized: () => void) {
  const [loaded, setLoaded] = useState<{ byDate: Map<string, Mood>; month: string }>()
  useEffect(() => {
    const controller = new AbortController()
    const [year, number] = month.split('-').map(Number)
    const lastDay = new Date(year, number, 0).getDate()
    moodApi.range(`${month}-01`, `${month}-${lastDay}`, controller.signal)
      .then((result) => setLoaded({ byDate: new Map(result.moods.map((item) => [item.date, item.mood])), month }))
      .catch((error: unknown) => {
        // Moods are extra here; the calendar reports connection problems itself.
        if (!controller.signal.aborted && error instanceof ApiError && error.status === 401) onUnauthorized()
      })
    return () => controller.abort()
  }, [month, onUnauthorized])
  return loaded?.month === month ? loaded.byDate : undefined
}
