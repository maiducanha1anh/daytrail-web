import { useState } from 'react'
import { setThemeChoice, themeChoice, type ThemeChoice } from '../../theme'

const choices: [ThemeChoice, string][] = [['system', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']]

export function ThemePanel() {
  const [choice, setChoice] = useState(themeChoice)
  return <section className="profile-account" aria-labelledby="theme-title">
    <div className="profile-account-heading"><div><h2 id="theme-title">Giao diện</h2></div></div>
    <div className="calendar-view-switch theme-switch" role="group" aria-labelledby="theme-title">{choices.map(([value, label]) =>
      <button key={value} type="button" className={choice === value ? 'active' : ''} aria-pressed={choice === value} onClick={() => { setThemeChoice(value); setChoice(value) }}>{label}</button>)}
    </div>
  </section>
}
