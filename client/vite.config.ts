import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'BACKEND_')

  return {
    plugins: [vue()],

    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,

      proxy: {
        '/api': {
          target: env.BACKEND_URL || 'http://127.0.0.1:3000',
          changeOrigin: true,
        },
      },
    },

    test: {
      environment: 'jsdom',
      include: [
        'test/**/*.test.ts',
        'test/**/*.spec.ts',
      ],
    },
  }
})