import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // На GitHub Pages проект живёт по адресу /<repo>/, локально — в корне.
  base: process.env.GITHUB_ACTIONS ? '/larek-chain/' : '/',
  plugins: [react(), tailwindcss()],
})
