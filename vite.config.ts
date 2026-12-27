import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))

/** Кладёт ту же оболочку в dist/remote/, чтобы пульт открывался по /remote/. */
function remoteEntry(): Plugin {
  return {
    name: 'remote-entry',
    closeBundle() {
      const dist = resolve(root, 'dist')
      mkdirSync(resolve(dist, 'remote'), { recursive: true })
      copyFileSync(resolve(dist, 'index.html'), resolve(dist, 'remote/index.html'))
    },
  }
}

export default defineConfig({
  plugins: [react(), remoteEntry()],
  server: {
    host: '127.0.0.1',
    port: 4177,
  },
  preview: {
    host: '127.0.0.1',
    port: 4177,
  },
})
