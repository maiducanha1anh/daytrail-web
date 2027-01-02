import { useState } from 'react'
import { haptic } from '../../effects'
import { PickerDialog } from '../../pickers/PickerDialog'
import { type Sticker, stickerGroups, stickers } from './stickers'

/** Every sticker, one kind at a time. */
export function StickerPicker({ onChoose, onClose }: { onChoose: (sticker: Sticker) => void; onClose: () => void }) {
  const [group, setGroup] = useState(stickerGroups[0])
  return <PickerDialog label="Chọn nhãn dán" onClose={onClose}>
    <div className="sticker-picker-heading"><h2>Nhãn dán</h2><button className="dialog-close" type="button" onClick={onClose} aria-label="Đóng">×</button></div>
    <div className="sticker-groups" role="group" aria-label="Loại nhãn dán">{stickerGroups.map((item) => <button key={item} type="button" aria-pressed={item === group} onClick={() => setGroup(item)}>{item}</button>)}</div>
    <div className="sticker-choices">{stickers.filter((item) => item.group === group).map((item) => <button key={item.name} type="button" aria-label={item.label} onClick={() => { haptic(); onChoose(item) }}>
      <img src={item.url} alt="" />{item.group !== 'Lời nhắn' && <small>{item.label}</small>}
    </button>)}</div>
  </PickerDialog>
}
