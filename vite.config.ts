import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/wishcraft-birthday-generator-app/',
  worker: { format: 'es' },
  test: {
    environment: 'node',
  },
})
