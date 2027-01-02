import type { Plugin } from 'postcss'

// A finger cannot hover, so a phone leaves the hover look on the last button that was touched.
// While the styles are built, every such rule is limited to devices with a mouse or a trackpad.

const MOUSE = '(hover: hover) and (pointer: fine)'

export function hoverOnly(): Plugin {
  return {
    postcssPlugin: 'daytrail-hover-only',
    Once(root, { AtRule }) {
      root.walkRules(/:hover/, (rule) => {
        const parent = rule.parent
        if (parent?.type === 'atrule' && 'params' in parent && parent.params === MOUSE) return
        const hovering = rule.selectors.filter((selector) => selector.includes(':hover'))
        const others = rule.selectors.filter((selector) => !selector.includes(':hover'))
        const media = new AtRule({ name: 'media', params: MOUSE })
        media.append(rule.clone({ selectors: hovering }))
        rule.after(media)
        if (others.length > 0) rule.selectors = others
        else rule.remove()
      })
    },
  }
}
