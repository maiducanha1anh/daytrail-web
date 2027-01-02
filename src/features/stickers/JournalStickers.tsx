import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api'
import { haptic } from '../../effects'
import { DAY_STICKERS_MAX, stickerApi } from './api'
import { StickerPicker } from './StickerPicker'
import { findSticker } from './stickers'

/** The same place always gets the same small tilt, as if stuck on by hand. */
const tilt = (index: number) => [-7, 5, -3, 8, -5, 3][index % 6]

/** Stickers on a day's journal page. They are saved at once, apart from the text. */
export function JournalStickers({ date, onUnauthorized }: { date: string; onUnauthorized: () => void }) {
  const [names, setNames] = useState<string[]>(() => stickerApi.keptDay(date) ?? [])
  const [picking, setPicking] = useState(false)
  const [selected, setSelected] = useState<number>()
  const [fresh, setFresh] = useState(-1)
  const [error, setError] = useState('')
  const savedRef = useRef(names)
  const wantedRef = useRef<string[] | undefined>(undefined)
  const savingRef = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    const load = () => void stickerApi.day(date, controller.signal).then((day) => {
      // Something stuck on meanwhile is newer than this answer.
      if (controller.signal.aborted || savingRef.current) return
      savedRef.current = day
      setNames(day)
    }).catch((caught: unknown) => {
      // The journal next to it already reports a lost connection.
      if (!controller.signal.aborted && caught instanceof ApiError && caught.status === 401) onUnauthorized()
    })
    load()
    window.addEventListener('online', load)
    return () => { controller.abort(); window.removeEventListener('online', load) }
  }, [date, onUnauthorized])

  /** Shows the change at once; quick changes after each other are sent in order, the last one wins. */
  async function change(next: string[]) {
    setNames(next)
    setSelected(undefined)
    setError('')
    wantedRef.current = next
    if (savingRef.current) return
    savingRef.current = true
    try {
      while (wantedRef.current) {
        const wanted: string[] = wantedRef.current
        wantedRef.current = undefined
        await stickerApi.set(date, wanted)
        savedRef.current = wanted
      }
    } catch (caught) {
      wantedRef.current = undefined
      setNames(savedRef.current)
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(caught instanceof ApiError && caught.kind === 'network' ? 'Cần có mạng để dán nhãn.' : 'Chưa lưu được nhãn dán. Hãy thử lại.')
    } finally {
      savingRef.current = false
    }
  }

  function add(name: string) {
    setPicking(false)
    setFresh(names.length)
    void change([...names, name])
  }

  const full = names.length >= DAY_STICKERS_MAX
  return <div className="journal-stickers">
    <span id={`stickers-${date}`}>Nhãn dán của ngày</span>
    <div role="group" aria-labelledby={`stickers-${date}`}>
      {names.map((name, index) => {
        const sticker = findSticker(name)
        return sticker && <span key={`${index}-${name}`} className={`journal-sticker${index === fresh ? ' is-fresh' : ''}`} style={{ rotate: `${tilt(index)}deg` }}>
          <button type="button" aria-expanded={selected === index} aria-label={`Nhãn ${sticker.label}`} onClick={() => setSelected(selected === index ? undefined : index)}><img src={sticker.url} alt="" /></button>
          {selected === index && <button className="sticker-remove" type="button" aria-label={`Gỡ nhãn ${sticker.label}`} onClick={() => { haptic(); setFresh(-1); void change(names.filter((_, position) => position !== index)) }}>×</button>}
        </span>
      })}
      {!full && <button className="sticker-add" type="button" onClick={() => setPicking(true)}><span aria-hidden="true">＋</span>{names.length === 0 ? 'Dán nhãn' : <span className="sr-only">Dán thêm nhãn</span>}</button>}
    </div>
    {error && <p className="form-message error" role="alert">{error}</p>}
    {picking && <StickerPicker onChoose={(sticker) => add(sticker.name)} onClose={() => setPicking(false)} />}
  </div>
}
