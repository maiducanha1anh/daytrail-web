import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ServerWakingNotice } from './native/ServerWakingNotice'
import { setUpAppShell } from './native/shell'
import { setUpTheme } from './theme'
import './styles.css'

setUpAppShell()
setUpTheme()

createRoot(document.getElementById('root')!).render(<StrictMode><App /><ServerWakingNotice /></StrictMode>)
