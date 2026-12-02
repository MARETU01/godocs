import { lstat, readdir, realpath } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = await realpath(fileURLToPath(new URL('../', import.meta.url)))

export async function inspect(path) {
  try { return await lstat(path) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export async function confined(base, path) {
  const rel = relative(base, path)
  if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) {
    throw new Error('Path must be below its workspace root: ' + path)
  }
  let current = base
  const segments = rel.split(sep)
  for (const [index, part] of segments.entries()) {
    current = join(current, part)
    const info = await inspect(current)
    if (!info) return
    if (info.isSymbolicLink() || (index < segments.length - 1 && !info.isDirectory())) {
      throw new Error('Unsafe workspace path: ' + current)
    }
  }
}

export async function regularTree(path) {
  const info = await lstat(path)
  if (info.isDirectory()) {
    for (const item of await readdir(path)) await regularTree(join(path, item))
  } else if (!info.isFile()) {
    throw new Error('Expected a regular file or directory: ' + path)
  }
}

export function workspacePath(path) { return resolve(root, path) }
