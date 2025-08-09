import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    manifest: true,
    // Add this line to explicitly set the output directory to 'dist'
    // This should ensure manifest.json is placed directly inside 'dist'
    outDir: 'dist',
  },
})