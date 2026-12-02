import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { confined, inspect, root } from './paths.mjs'

const directories = ['frontend/dist','internal/webassets/dist','frontend/playwright-report','frontend/test-results']
const binaries = ['release/godocs','release/godocs.exe']
const targets = [...directories,...binaries].map(relative => join(root, relative))
for (const [i, path] of targets.entries()) {
  await confined(root, path)
  const info = await inspect(path)
  if (info && !(i < directories.length ? info.isDirectory() : info.isFile())) {
    throw new Error('Unexpected build output type: ' + path)
  }
}
for (const [i, path] of targets.entries()) {
  await rm(path, {recursive:i < directories.length, force:true})
}
