import { useEffect, useState } from 'react'
import { ApiError } from '../../api'
import { journeyApi, keptJourney } from '../journey/api'
import { MemoryDayCard } from '../journey/JourneyCards'
import type { JourneyMemory } from '../journey/types'

function ago(months: number) {
  if (months === 1) return 'Tháng trước'
  return months < 12 ? `${months} tháng trước` : months === 12 ? 'Năm trước' : `${months / 12} năm trước`
}

/** What was written or photographed on this day before; nothing at all when there is none. */
export function Memories({ date, onOpen, onUnauthorized }: { date: string; onOpen: (date: string) => void; onUnauthorized: () => void }) {
  const [memories, setMemories] = useState<JourneyMemory[]>(() => keptJourney.memories(date) ?? [])
  useEffect(() => {
    const controller = new AbortController()
    journeyApi.memories(date, controller.signal).then((result) => setMemories(result.memories)).catch((error: unknown) => {
      // A surprise, not something the user waits for: without a connection it simply does not appear.
      if (!controller.signal.aborted && error instanceof ApiError && error.status === 401) onUnauthorized()
    })
    return () => controller.abort()
  }, [date, onUnauthorized])

  if (memories.length === 0) return null
  return <section className="content-card memories-card" aria-labelledby="memories-title">
    <div className="section-heading"><h2 id="memories-title">Ngày này trước đây</h2></div>
    <div className="memories-list">{memories.map((memory) => <div key={memory.date}>
      <p className="eyebrow">{ago(memory.monthsAgo)}</p>
      <MemoryDayCard day={memory} onOpen={() => onOpen(memory.date)} onOpenImage={() => onOpen(memory.date)} onUnauthorized={onUnauthorized} />
    </div>)}</div>
  </section>
}
