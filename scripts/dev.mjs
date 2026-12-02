import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { root } from './paths.mjs'
import { supervise } from './processes.mjs'

const dir = await mkdtemp(join(tmpdir(),'godocs-dev-'))
const binary = join(dir, process.platform === 'win32' ? 'godocs.exe' : 'godocs')
try {
  execFileSync(process.env.GODOCS_GO || 'go',['build','-o',binary,'./cmd'],{cwd:root,stdio:'inherit'})
  const app = supervise()
  try {
    app.start(binary,[],{cwd:root})
    app.start(process.execPath,[join(root,'frontend/node_modules/vite/bin/vite.js')],{cwd:join(root,'frontend')})
    process.exitCode = await app.wait()
  } finally { app.stop() }
} finally { await rm(dir,{recursive:true,force:true}) }
