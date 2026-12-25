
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
            let key

            if (path.includes('receive-payment')) {
              key = env.RECEIVE_PAYMENT_KEY
            } else if (path.includes('process-payment')) {
              key = env.PROCESS_PAYMENT_KEY
            } else if (path.includes('payment-history')) {
              key = env.PAYMENT_HISTORY_KEY
            }

            return `${path}?code=${key}`
          },
        },
      },
    },
  }
})
