import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Extension pages load from chrome-extension://<id>/ — asset URLs phải là
  // relative, không phải absolute "/assets/...".
  base: './',
})
