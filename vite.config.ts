import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  // Production builds are served from https://<user>.github.io/honr/.
  // Dev server (used by Playwright) keeps the root base.
  base: command === 'build' ? '/honr/' : '/',
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
}))
