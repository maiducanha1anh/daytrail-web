import { useEffect, useMemo, useState } from 'react'
import { ApiError } from '../../api'
import { useMonthMoods } from '../moods/useMonthMoods'
import { taskApi } from '../tasks/api'
import { daysInMonth } from '../tasks/date'
import type { TaskSummary } from '../tasks/types'
import { journeyApi, keptJourney } from './api'
import { trailDays } from './trail'
import type { JourneyDayCard } from './types'

type Loaded = { cards: JourneyDayCard[]; month: string; summaries: TaskSummary[] }

/** Everything the path of a month shows, or undefined until it is known. `month` is YYYY-MM. */
export function useTrail(month: string, onUnauthorized: () => void) {
  const [year, number] = month.split('-').map(Number)
  const length = daysInMonth(year, number - 1)
  const from = `${month}-01`
  const to = `${month}-${length}`
  const moods = useMonthMoods(month, onUnauthorized)
  const [loaded, setLoaded] = useState<Loaded>()
  const kept = useMemo(() => {
    const first = keptJourney.days(from, to)
    const summaries = taskApi.keptSummaries(from, to)
    return first && first.pagination.pages <= 1 && summaries ? { cards: first.days, summaries } : undefined
  }, [from, to])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    // A page holds 20 days, so a full month has two.
    const cards = journeyApi.days(from, to, 1, signal).then(async (first) => first.pagination.pages > 1 ? [...first.days, ...(await journeyApi.days(from, to, 2, signal)).days] : first.days)
    Promise.all([cards, taskApi.summaries(from, to, signal)]).then(([days, { summaries }]) => {
      if (!signal.aborted) setLoaded({ cards: days, month, summaries })
    }).catch((error: unknown) => {
      // The path is extra; the page around it already reports a lost connection.
      if (!signal.aborted && error instanceof ApiError && error.status === 401) onUnauthorized()
    })
    return () => controller.abort()
  }, [from, month, onUnauthorized, to])

  const data = loaded?.month === month ? loaded : kept
  return useMemo(() => data && trailDays(from, length, data.cards, data.summaries, moods), [data, from, length, moods])
}
