import { MoodFace } from './MoodFace'
import { moods, type Mood } from './moods'

/** How many days of the month had each mood. */
export function MonthMoods({ byDate }: { byDate: Map<string, Mood> }) {
  if (byDate.size === 0) return null
  const values = [...byDate.values()]
  return <div className="month-moods" role="group" aria-label="Tâm trạng trong tháng">
    <strong>Tâm trạng</strong>
    {moods.map(({ label, mood }) => {
      const days = values.filter((value) => value === mood).length
      return days > 0 && <span key={mood} title={label}><MoodFace mood={mood} />{days} ngày<span className="sr-only"> {label}</span></span>
    })}
  </div>
}
