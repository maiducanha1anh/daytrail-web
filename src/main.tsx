import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ServerWakingNotice } from './native/ServerWakingNotice'
import { setUpAppShell } from './native/shell'
import './styles.css'

setUpAppShell()

createRoot(document.getElementById('root')!).render(<StrictMode><App /><ServerWakingNotice /></StrictMode>)
