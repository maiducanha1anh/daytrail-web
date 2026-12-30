import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { darkTheme } from './dark-theme.ts'
export default defineConfig({ css: { postcss: { plugins: [darkTheme()] } }, plugins: [react()] })
