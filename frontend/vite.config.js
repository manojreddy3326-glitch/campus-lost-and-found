import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative base so the production build also works from a sub-path
  // (GitHub Pages, Netlify drop, or a static preview server).
  base: './',
  server: {
    port: 5173,
  },
})
