import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The API sends no CORS headers, so the browser reaches it through this proxy.
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      // Only the service's description, to show whether Justdial is running. Keep in step with JUSTDIAL_API_URL.
      '/justdial-status': {
        target: 'http://127.0.0.1:8001',
        rewrite: () => '/openapi.json',
      },
    },
  },
})
