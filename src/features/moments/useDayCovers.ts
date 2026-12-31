import { useEffect, useMemo, useState } from 'react'
import { ApiError } from '../../api'
import type { MediaAsset } from '../media/types'
import { momentApi } from './api'

/** The photo that represents each day of a month (YYYY-MM). The calendar still works when photos cannot be loaded. */
export function useDayCovers(month: string, revision: string, onUnauthorized: () => void) {
  const [result, setResult] = useState<{ covers: Map<string, MediaAsset>; failed: boolean; month: string }>()
  const kept = useMemo(() => {
    const covers = momentApi.keptCovers(month)
    return covers && { covers: new Map(covers.map((cover) => [cover.date, cover.image])), failed: false, month }
  }, [month])

  useEffect(() => {
    const controller = new AbortController()
    momentApi.covers(month, controller.signal).then(({ covers }) => {
      if (!controller.signal.aborted) setResult({ covers: new Map(covers.map((cover) => [cover.date, cover.image])), failed: false, month })
    }).catch((caught: unknown) => {
      if (controller.signal.aborted) return
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setResult((current) => ({ covers: current?.month === month ? current.covers : kept?.covers ?? new Map(), failed: true, month }))
    })
    return () => controller.abort()
  }, [kept, month, onUnauthorized, revision])

  return result?.month === month ? result : kept
}
