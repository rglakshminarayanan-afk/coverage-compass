import { defineConfig } from '@playwright/test'

// API-only tests: no browser is launched.
// BFF_BASE_URL set   -> test the real BFF
// BFF_BASE_URL unset -> start the local stub
const external = process.env.BFF_BASE_URL
const baseURL = external || 'http://127.0.0.1:4010'

export default defineConfig({
  testDir: 'tests/contract',
  testMatch: '**/*.contract.spec.js',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['list'], ['junit', { outputFile: 'reports/contract-junit.xml' }]]
    : 'list',
  use: { baseURL, extraHTTPHeaders: { accept: 'application/json' } },
  webServer: external
    ? undefined
    : {
        command: 'node tests/contract/stub-bff.mjs',
        url: `${baseURL}/health`,
        reuseExistingServer: !process.env.CI,
      },
})
