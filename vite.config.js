import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import swFiles from './sw-plugin.js'

export default defineConfig({
  plugins: [react(), swFiles()],
})
