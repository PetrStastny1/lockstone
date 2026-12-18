import { defineConfig, devices } from '@playwright/test'

const port = process.env.E2E_PORT ?? '43391'
const url = `http://127.0.0.1:${port}`
// The CrazyGames Full Launch build for e2e/crazygames.spec.ts (the SDK itself is replaced by a fake in the test).
const cgPort = String(Number(port) + 1)

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: url,
    launchOptions: { executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' },
  },
  webServer: [
    { command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`, url, reuseExistingServer: false },
    {
      command: `npm run dev -- --mode crazygames-full --host 127.0.0.1 --port ${cgPort} --strictPort`,
      url: `http://127.0.0.1:${cgPort}`,
      reuseExistingServer: false,
    },
  ],
})
