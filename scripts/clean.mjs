import { rm } from 'node:fs/promises'

for (const file of ['frontend/dist/', 'internal/webassets/dist/', 'frontend/playwright-report/', 'frontend/test-results/', 'release/godocs', 'release/godocs.exe']) {
  await rm(new URL('../' + file, import.meta.url), { recursive: true, force: true })
}
