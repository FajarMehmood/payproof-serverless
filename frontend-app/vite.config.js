
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': {
          target: 'https://payproof-functions-fajar-fqhwd9dwh8cdcscp.swedencentral-01.azurewebsites.net',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => {
            const key = path.includes('receive-payment')
              ? env.RECEIVE_PAYMENT_KEY
              : env.PROCESS_PAYMENT_KEY

            return `${path}?code=${key}`
          },
        },
      },
    },
  }
})
