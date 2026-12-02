import { cp, lstat, mkdtemp, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { confined, inspect, regularTree, root } from './paths.mjs'

export async function publishAssets(base, source, target) {
  await confined(base, source)
  await confined(base, target)
  const index = await lstat(join(source, 'index.html'))
  if (!index.isFile() || index.size === 0) throw new Error('Build output is missing a usable index.html')
  await regularTree(source)
  const previous = await inspect(target)
  if (previous && !previous.isDirectory()) throw new Error('Embedded asset target must be a directory')
  const scratch = await mkdtemp(join(dirname(target), '.stage-'))
  const next = join(scratch, 'next')
  const backup = join(scratch, 'previous')
  let preserve = false
  try {
    await cp(source, next, { recursive: true, errorOnExist: true, force: false })
    if (previous) await rename(target, backup)
    try {
      await rename(next, target)
    } catch (error) {
      if (previous) {
        try { await rename(backup, target) } catch (restore) {
          preserve = true
          throw new AggregateError([error, restore], 'Previous assets kept at ' + backup)
        }
      }
      throw error
    }
  } finally {
    if (!preserve) await rm(scratch, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await publishAssets(root, join(root,'frontend/dist'), join(root,'internal/webassets/dist'))
}
