import { defineConfig } from '@playwright/test'

const port = Number(process.env.GODOCS_E2E_PORT || 19816)
const external = process.env.GODOCS_E2E_BASE_URL
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 35_000,
  reporter: [['list'],['html',{open:'never'}]],
  use: { baseURL: external || 'http://127.0.0.1:' + port, locale:'en-US', trace:'retain-on-failure' },
  webServer: external ? undefined : {
    command: 'node e2e/server.mjs',
    url: 'http://127.0.0.1:' + port + '/api/v1/health',
    timeout: 90_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 4000 },
  },
  projects: [
    { name: 'chromium', use: { browserName:'chromium' } },
    { name: 'webkit', use: { browserName:'webkit' } },
  ],
})
