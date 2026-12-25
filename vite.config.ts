import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: "/Alter/",
  server: {
    watch: {
      // Visual Studio keeps its local search index locked while the solution is open.
      ignored: path => /(^|[\\/])\.vs([\\/]|$)/i.test(path),
    },
  },
  plugins: [react()],
})
