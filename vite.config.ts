import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { darkTheme } from './dark-theme.ts'
import { hoverOnly } from './hover-only.ts'
export default defineConfig({ css: { postcss: { plugins: [hoverOnly(), darkTheme()] } }, plugins: [react()] })
