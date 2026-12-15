import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // API_PROXY_TARGET has no VITE_ prefix on purpose: it is read here only and never reaches the bundle.
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxy = {
    '/api': { target: env.API_PROXY_TARGET || 'http://localhost:5000' },
  }

  return {
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      // The backend redirects to CLIENT_URL (default http://localhost:5173) after sign-in,
      // so the dev server must never silently move to another port.
      port: 5173,
      strictPort: true,
      proxy: apiProxy,
    },
    preview: { proxy: apiProxy },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
    },
  }
})
