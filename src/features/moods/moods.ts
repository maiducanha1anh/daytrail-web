export type Mood = 'great' | 'good' | 'okay' | 'low' | 'bad'

export const moods: { label: string; mood: Mood }[] = [
  { label: 'Tuyệt vời', mood: 'great' },
  { label: 'Vui', mood: 'good' },
  { label: 'Bình thường', mood: 'okay' },
  { label: 'Buồn', mood: 'low' },
  { label: 'Rất tệ', mood: 'bad' },
]

export const moodLabel = (mood: Mood) => moods.find((item) => item.mood === mood)?.label ?? ''
