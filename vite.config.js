import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' permite publicar en GitHub Pages dentro de /nombre-del-repo/
export default defineConfig({
  plugins: [react()],
  base: './',
})
