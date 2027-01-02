// DayTrail's own stickers. Each one is a small SVG, so it stays sharp on a photo of any size and
// looks the same on every phone. Names are stored on the server: never rename or reuse one.

export type StickerGroup = 'Cảm xúc' | 'Trong ngày' | 'Lời nhắn'
export type Sticker = { group: StickerGroup; label: string; name: string; ratio: number; url: string }

const INK = '#234438'

/** White edge like a cut-out sticker, then the picture itself. */
function svg(width: number, outline: string, art: string) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width * 4}" height="400" viewBox="0 0 ${width} 100">`
    + `<g fill="#14291f" stroke="#14291f" stroke-width="11" stroke-linejoin="round" stroke-linecap="round" opacity=".16" transform="translate(0 2)">${outline}</g>`
    + `<g fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round" stroke-linecap="round">${outline}</g>`
    + `<g fill="none" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">${art}</g></svg>`)}`
}

const sticker = (group: StickerGroup, name: string, label: string, outline: string, art: string, width = 100): Sticker =>
  ({ group, label, name, ratio: width / 100, url: svg(width, outline, art) })

const dot = (x: number, y: number, radius = 4) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${INK}" stroke="none"/>`
const fill = (color: string, shape: string) => `<g fill="${color}" stroke="none">${shape}</g>`
const eyes = dot(37, 45) + dot(63, 45)
const closedEyes = '<path d="M30 46q6 6 12 0M58 46q6 6 12 0"/>'
const happyEyes = '<path d="M30 47q6-8 12 0M58 47q6-8 12 0"/>'
const smile = '<path d="M36 60q14 13 28 0"/>'
const openSmile = `<path d="M34 57h32a16 16 0 0 1-32 0Z" fill="${INK}"/><path d="M42 69q8-5 16 0-8 7-16 0Z" fill="#e5796b" stroke="none"/>`
const frown = '<path d="M38 67q12-11 24 0"/>'
const cheeks = '<g fill="#e5796b" stroke="none" opacity=".5"><ellipse cx="28" cy="58" rx="6" ry="4"/><ellipse cx="72" cy="58" rx="6" ry="4"/></g>'
const heart = (x: number, y: number, size: number) => `<path transform="translate(${x} ${y}) scale(${size})" d="M0 9C-12 1-9-9-3.5-8-1-7.6 0-5 0-5S1-7.6 3.5-8C9-9 12 1 0 9Z"/>`

const HEAD = '<circle cx="50" cy="50" r="36"/>'
const face = (name: string, label: string, color: string, art: string, extra = '') =>
  sticker('Cảm xúc', name, label, HEAD + extra, fill(color, HEAD) + art)

const TEAR = '<path d="M30 56q-7 10 0 14 7-4 0-14Z"/>'
const ZZZ = '<path d="M72 14h10l-10 10h10M84 2h7l-7 7h7" fill="none"/>'
const SWEAT = '<path d="M80 20q-8 11 0 15 8-4 0-15Z"/>'
const MASK = '<path d="M26 55q24-10 48 0l-3 15q-21 14-42 0Z"/>'

const thing = (name: string, label: string, outline: string, art: string) => sticker('Trong ngày', name, label, outline, art)

const CUP = '<path d="M22 42h46v22a18 18 0 0 1-18 18H40a18 18 0 0 1-18-18Z"/><path d="M68 48h6a9 9 0 0 1 0 18h-7" fill="none"/>'
const BOWL = '<path d="M14 50h72q-3 30-26 33H40Q17 80 14 50Z"/><path d="M58 44 78 14M67 45 86 18" fill="none"/>'
const BOOK = '<path d="M50 30Q34 20 14 25v48q20-5 36 5 16-10 36-5V25q-20-5-36 5Z"/>'
const LAPTOP = '<path d="M22 24h56v40H22Z"/><path d="M12 68h76l-6 10H18Z"/>'
const DUMBBELL = '<path d="M20 34h12v32H20ZM68 34h12v32H68ZM10 41h10v18H10ZM80 41h10v18H80ZM32 46h36v8H32Z"/>'
const NOTE = '<path d="M38 26 74 18v42" fill="none"/><ellipse cx="30" cy="70" rx="11" ry="9"/><ellipse cx="66" cy="62" rx="11" ry="9"/><path d="M38 70V26l36-8v12L38 38" />'
const CLOUD = '<path d="M30 60a15 15 0 0 1 0-30 21 21 0 0 1 40-3 17 17 0 0 1 1 33Z"/>'
const SUN = '<circle cx="50" cy="50" r="20"/><path d="M50 12v8M50 80v8M12 50h8M80 50h8M23 23l6 6M71 71l6 6M77 23l-6 6M29 71l-6 6" fill="none"/>'
const MOON = '<path d="M62 14A37 37 0 1 0 86 62 31 31 0 0 1 62 14Z"/>'
const STAR = '<path d="M50 12 61 37l27 3-20 18 6 27-24-14-24 14 6-27-20-18 27-3Z"/>'
const HEART = '<path d="M50 86C2 54 14 14 36 18 46 20 50 30 50 30S54 20 64 18C86 14 98 54 50 86Z"/>'
const PETALS = [0, 72, 144, 216, 288].map((angle) => `<ellipse cx="50" cy="30" rx="12" ry="16" transform="rotate(${angle} 50 50)"/>`).join('')
const CAT = '<path d="M20 20 38 30h24l18-10v36a30 27 0 0 1-60 0Z"/>'
const PLANE = '<path d="M88 14 10 46l24 11 7 27 13-18 19 9Z"/>'
const CAKE = '<path d="M18 52h64v30H18Z"/><path d="M50 52V34" fill="none"/><path d="M50 16q-8 10 0 15 8-5 0-15Z"/>'
const SPROUT = '<path d="M50 62V40" fill="none"/><path d="M50 44Q24 46 20 22 46 20 50 44ZM50 38q2-22 30-22-2 24-30 22Z"/><path d="M28 62h44l-6 24H34Z"/>'
const GIFT = '<path d="M20 44h60v38H20ZM15 30h70v14H15Z"/><path d="M50 30Q26 28 32 15q10-7 18 15 8-22 18-15 6 13-18 15Z"/>'
const MOTORBIKE = '<circle cx="24" cy="70" r="13"/><circle cx="76" cy="70" r="13"/><path d="M24 70 36 48h26l14 22M36 48l-10-4M62 48l-6-20h12M40 70h22" fill="none"/>'

/** Short words on a slightly tilted label. */
function words(name: string, text: string, paper: string, ink = '#fff') {
  const width = Math.round(34 + text.length * 14.5)
  const label = `<rect x="9" y="27" width="${width - 18}" height="46" rx="15" transform="rotate(-3 ${width / 2} 50)"/>`
  const writing = `<text x="${width / 2}" y="59" text-anchor="middle" textLength="${width - 42}" lengthAdjust="spacingAndGlyphs" transform="rotate(-3 ${width / 2} 50)" font-family="'Be Vietnam Pro','SF Pro Rounded','Segoe UI',system-ui,sans-serif" font-size="26" font-weight="800" fill="${ink}" stroke="none">${text}</text>`
  return sticker('Lời nhắn', name, text, label, fill(paper, label) + writing, width)
}

export const stickers: Sticker[] = [
  face('vui', 'Vui', '#f2b84b', eyes + smile + cheeks),
  face('cuoi-to', 'Cười lớn', '#f5c765', happyEyes + openSmile),
  face('dang-yeu', 'Yêu quá', '#f4a6a0', fill('#c9402f', heart(36, 45, 1) + heart(64, 45, 1)) + openSmile),
  face('ngau', 'Ngầu', '#b9d583', `<path d="M24 41h22v5a10 9 0 0 1-22 0ZM54 41h22v5a10 9 0 0 1-22 0ZM46 43h8" fill="${INK}"/><path d="M40 64q12 6 20-3"/>`),
  face('binh-yen', 'Bình yên', '#b7d7c3', closedEyes + smile + cheeks),
  face('ngai', 'Ngại ngùng', '#f6c9a8', happyEyes + '<path d="M43 62q7 5 14 0"/><g stroke="#d2604f" stroke-width="2.6"><path d="M22 60l4-6M28 62l4-6M68 62l4-6M74 60l4-6"/></g>'),
  face('tinh-nghich', 'Tinh nghịch', '#f2b84b', dot(37, 45) + `<path d="M57 46h13"/><path d="M36 58q14 9 28 0"/><path d="M48 63v8a7 7 0 0 0 14 0v-10Z" fill="#e5796b"/>`),
  face('ngac-nhien', 'Ngạc nhiên', '#a9cde0', dot(36, 42, 5) + dot(64, 42, 5) + `<ellipse cx="50" cy="66" rx="7" ry="9" fill="${INK}"/><path d="M29 31q6-5 12-2M59 29q6-3 12 2"/>`),
  face('buon', 'Buồn', '#a5c3d6', eyes + frown + fill('#4f93c4', TEAR)),
  face('khoc', 'Khóc', '#8fb8d2', closedEyes + `<path d="M38 72q12-16 24 0Z" fill="${INK}"/>` + fill('#4f93c4', '<path d="M31 52h8v26q-4 4-8 0ZM61 52h8v26q-4 4-8 0Z"/>')),
  face('gian', 'Giận', '#e58a76', eyes + '<path d="M28 34l14 6M72 34l-14 6"/>' + frown),
  face('met', 'Mệt', '#d5cfbb', '<path d="M31 41l10 8M41 41l-10 8M59 41l10 8M69 41l-10 8"/><path d="M36 66q5-6 9 0t9 0 9 0"/>'),
  face('buon-ngu', 'Buồn ngủ', '#c5bfe0', closedEyes + '<ellipse cx="50" cy="65" rx="5" ry="6"/>' + `<g stroke="${INK}">${ZZZ}</g>`, ZZZ),
  face('lo-lang', 'Lo lắng', '#e7dba5', eyes + '<path d="M29 35l12-4M71 35l-12-4M37 66q5-6 9 0t9 0 8 0"/>' + fill('#4f93c4', SWEAT), SWEAT),
  face('om', 'Ốm', '#cfe0a5', closedEyes + fill('#fff', MASK) + `<g>${MASK}<path d="M15 50l12 6M85 50l-12 6M38 64h24"/></g>`),

  thing('ca-phe', 'Cà phê', CUP + '<path d="M36 32q-5-6 0-12M50 32q-5-6 0-12" fill="none"/>', fill('#c98f5a', '<path d="M22 42h46v22a18 18 0 0 1-18 18H40a18 18 0 0 1-18-18Z"/>') + CUP + '<path d="M36 32q-5-6 0-12M50 32q-5-6 0-12"/>'),
  thing('an-ngon', 'Ăn ngon', BOWL + '<path d="M22 50q4-16 20-12 14-8 30 12Z"/>', fill('#f6dfa6', '<path d="M22 50q4-16 20-12 14-8 30 12Z"/>') + fill('#d2604f', '<path d="M14 50h72q-3 30-26 33H40Q17 80 14 50Z"/>') + '<path d="M22 50q4-16 20-12 14-8 30 12Z"/>' + BOWL + '<path d="M28 62q22 8 44 0" stroke="#fff" opacity=".7"/>'),
  thing('doc-sach', 'Đọc sách', BOOK, fill('#fdf3d7', BOOK) + BOOK + '<path d="M50 30v48M24 37q9-1 17 3M24 50q9-1 17 3M76 37q-9-1-17 3M76 50q-9-1-17 3"/>'),
  thing('lam-viec', 'Làm việc', LAPTOP, fill('#a9cde0', LAPTOP) + LAPTOP + '<path d="M34 50l9-9 8 6 14-13"/>'),
  thing('tap-the-duc', 'Tập thể dục', DUMBBELL, fill('#496a42', DUMBBELL) + DUMBBELL),
  thing('am-nhac', 'Âm nhạc', NOTE, fill('#b38bc9', NOTE) + NOTE),
  thing('di-choi', 'Đi chơi', MOTORBIKE, fill('#f2b84b', '<circle cx="24" cy="70" r="13"/><circle cx="76" cy="70" r="13"/>') + MOTORBIKE + dot(24, 70) + dot(76, 70)),
  thing('du-lich', 'Du lịch', PLANE, fill('#7fb6d6', PLANE) + PLANE + '<path d="M88 14 34 57M88 14 41 84"/>'),
  thing('nang', 'Nắng', SUN, fill('#f2b84b', '<circle cx="50" cy="50" r="20"/>') + SUN),
  thing('mua', 'Mưa', CLOUD + '<path d="M34 68l-4 14M50 68l-4 14M66 68l-4 14" fill="none"/>', fill('#c3d9e6', CLOUD) + CLOUD + '<path d="M34 68l-4 14M50 68l-4 14M66 68l-4 14" stroke="#4f93c4"/>'),
  thing('dem', 'Đêm', MOON, fill('#f5d98a', MOON) + MOON + dot(40, 52, 3) + '<path d="M36 66q8 4 14-1"/>'),
  thing('ngoi-sao', 'Ngôi sao', STAR, fill('#f2b84b', STAR) + STAR + dot(43, 50, 3) + dot(57, 50, 3) + '<path d="M44 59q6 5 12 0"/>'),
  thing('trai-tim', 'Trái tim', HEART, fill('#e0604f', HEART) + HEART + '<path d="M26 38q2-8 9-10" stroke="#fff"/>'),
  thing('bong-hoa', 'Bông hoa', PETALS, fill('#f4a6a0', PETALS) + PETALS + '<circle cx="50" cy="50" r="10" fill="#f2b84b"/>'),
  thing('meo', 'Mèo', CAT, fill('#f0b878', CAT) + CAT + dot(39, 51) + dot(61, 51) + '<path d="M44 62q3 4 6 0 3 4 6 0M14 56l14 2M14 66l14-2M86 56l-14 2M86 66l-14-2"/>'),
  thing('mam-cay', 'Lớn lên', SPROUT, fill('#8dbb6a', '<path d="M50 44Q24 46 20 22 46 20 50 44ZM50 38q2-22 30-22-2 24-30 22Z"/>') + fill('#c98f5a', '<path d="M28 62h44l-6 24H34Z"/>') + SPROUT),
  thing('sinh-nhat', 'Sinh nhật', CAKE, fill('#f4a6a0', '<path d="M18 52h64v30H18Z"/>') + fill('#f2b84b', '<path d="M50 16q-8 10 0 15 8-5 0-15Z"/>') + CAKE + '<path d="M18 62q8 9 16 0t16 0 16 0 16 0" stroke="#fff"/>'),
  thing('qua-tang', 'Món quà', GIFT, fill('#8dbb6a', GIFT) + GIFT + '<path d="M50 30v52"/>'),

  words('tuyet', 'Tuyệt!', '#e0604f'),
  words('co-len', 'Cố lên', '#496a42'),
  words('xong-roi', 'Xong rồi!', '#f2b84b', INK),
  words('yeu-doi', 'Yêu đời', '#d97fa0'),
  words('nho-qua', 'Nhớ quá', '#7f74b8'),
  words('met-xiu', 'Mệt xỉu', '#6b8799'),
  words('ngon-ghe', 'Ngon ghê', '#d98436'),
  words('chill', 'Chill thôi', '#3f8f8a'),
  words('ngay-dep', 'Ngày đẹp trời', '#4f93c4'),
  words('biet-on', 'Biết ơn', '#fdf3d7', INK),
]

const byName = new Map(stickers.map((item) => [item.name, item]))
/** Undefined for a sticker that only a newer version of the app knows. */
export const findSticker = (name: string) => byName.get(name)
export const stickerGroups: StickerGroup[] = ['Cảm xúc', 'Trong ngày', 'Lời nhắn']

const pictures = new Map<string, Promise<HTMLImageElement>>()
/** The sticker as a picture that can be painted onto a photo. */
export function stickerPicture(item: Sticker) {
  const ready = pictures.get(item.name) ?? (async () => {
    const picture = new Image()
    picture.src = item.url
    await picture.decode()
    return picture
  })()
  pictures.set(item.name, ready)
  return ready
}
