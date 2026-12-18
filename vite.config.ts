import { defineConfig } from 'vite'

// Relative paths so dist/ runs from any folder or portal iframe.
export default defineConfig({ base: './', build: { target: 'es2022' }, worker: { format: 'es' } })
