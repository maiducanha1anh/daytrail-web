import type { Plugin } from 'postcss'

// Writes the dark theme from the light one while the styles are built, so there is one set of rules
// to maintain. Each colour becomes a variable named after its use, because the same white is a card
// in one place and the text of a button in another. The dark values only apply under data-theme="dark".

type Role = 'bg' | 'fg' | 'line'
type Color = { alpha: number; blue: number; green: number; red: number }

const COLOR = /var\(--color-[\w-]+\)|#[\da-f]{3,8}\b|rgba?\([^)]*\)/gi
/** Page and card, chosen by hand; everything else is calculated around them. */
const CHOSEN: Record<string, string> = { 'bg-f7f5ee': '#111a16', 'bg-fffdf8': '#1a2621', 'bg-ffffff': '#1a2621', 'bg-f9efd9': '#25302a' }

function parse(text: string): Color {
  if (text.startsWith('#')) {
    const hex = text.length < 6 ? [...text.slice(1)].map((digit) => digit + digit).join('') : text.slice(1)
    const [red = 0, green = 0, blue = 0, alpha = 255] = (hex.match(/../g) ?? []).map((pair) => Number.parseInt(pair, 16))
    return { alpha: alpha / 255, blue, green, red }
  }
  const [red = 0, green = 0, blue = 0, alpha = 1] = (text.match(/[\d.]+/g) ?? []).map(Number)
  return { alpha, blue, green, red }
}

function measure({ blue, green, red }: Color) {
  const values = [red / 255, green / 255, blue / 255] as const
  const [r, g, b] = values
  const highest = Math.max(...values)
  const lowest = Math.min(...values)
  const chroma = highest - lowest
  const sector = chroma === 0 ? 0 : highest === r ? ((g - b) / chroma) % 6 : highest === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4
  return { chroma, hue: (sector * 60 + 360) % 360, light: (highest + lowest) / 2 }
}

const hsl = (hue: number, saturation: number, light: number, alpha: number) =>
  `hsl(${Math.round(hue)} ${Math.round(saturation * 100)}% ${(light * 100).toFixed(1)}%${alpha < 1 ? ` / ${alpha}` : ''})`

/** The dark counterpart, or undefined when the colour already works on a dark page. */
function darken(color: Color, role: Role) {
  const { chroma, hue, light } = measure(color)
  if (role === 'fg') return light < .62 ? hsl(chroma < .03 ? 150 : hue, Math.min(.45, .08 + chroma), .93 - light * .42, color.alpha) : undefined
  // See-through veils and strong greens keep their colour.
  if (color.alpha < .7 || (light > .3 && chroma > .3)) return undefined
  // Cream turns brown and pale olive turns mustard when dark, so both move to the greens of the page.
  const cream = hue > 30 && hue < 65 && chroma < .08
  const tint = chroma < .045 || cream
    ? { hue: 150, saturation: .14 }
    : { hue: hue >= 55 && hue < 135 ? 135 : hue, saturation: .12 + Math.min(chroma * 2, .26) }
  if (light > .5) return hsl(tint.hue, tint.saturation, (role === 'line' ? .22 : .14) + (1 - light) * .5, color.alpha)
  if (role === 'line') return hsl(hue, .3, .55, color.alpha)
  return light < .25 ? hsl(hue, .32, .25, color.alpha) : undefined
}

function roleOf(property: string): Role | undefined {
  if (/^(color|fill|stroke|caret-color|text-decoration-color)$/.test(property)) return 'fg'
  if (property.startsWith('background')) return 'bg'
  if (/^(border|outline|box-shadow)/.test(property)) return 'line'
  return undefined
}

export function darkTheme(): Plugin {
  return {
    postcssPlugin: 'daytrail-dark-theme',
    OnceExit(root, { Declaration, Rule }) {
      const named = new Map<string, string>()
      root.walkDecls(/^--color-/, (declaration) => { named.set(`var(${declaration.prop})`, declaration.value) })
      const literal = (text: string) => named.get(text) ?? text
      const dark = new Map<string, string>()

      root.walkRules((rule) => {
        const colors = (property: RegExp) => rule.nodes.flatMap((node) => node.type === 'decl' && property.test(node.prop) ? node.value.match(COLOR) ?? [] : [])
        const backgrounds = colors(/^background/)
        // Text written for a background that stays as it is must stay too.
        const keepText = backgrounds.length > 0 && backgrounds.every((text) => !darken(parse(literal(text)), 'bg'))
        rule.each((node) => {
          if (node.type !== 'decl' || node.prop.startsWith('--')) return
          const role = roleOf(node.prop)
          if (!role || (role === 'fg' && keepText)) return
          node.value = node.value.replace(COLOR, (text) => {
            const color = parse(literal(text))
            // A soft shadow stays; a solid ring is a line.
            if (node.prop === 'box-shadow' && color.alpha < 1) return text
            const code = [color.red, color.green, color.blue].map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')
            const name = `${role}-${code}${color.alpha < 1 ? `-${Math.round(color.alpha * 100)}` : ''}`
            const value = CHOSEN[name] ?? darken(color, role)
            if (!value) return text
            dark.set(`--${name}`, value)
            return `var(--${name}, ${literal(text)})`
          })
        })
      })
      if (dark.size === 0) return
      const rule = new Rule({ source: root.source, selector: ':root[data-theme="dark"]' })
      for (const [prop, value] of dark) rule.append(new Declaration({ prop, source: root.source, value }))
      rule.append(new Declaration({ prop: 'color-scheme', source: root.source, value: 'dark' }))
      root.append(rule)
    },
  }
}
