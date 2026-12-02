import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { root } from '../../scripts/paths.mjs'
import { supervise } from '../../scripts/processes.mjs'

const dir = await mkdtemp(join(tmpdir(),'godocs-e2e-'))
const exe = resolve(root, process.env.GODOCS_E2E_BINARY ||
  (process.platform === 'win32' ? 'release/godocs.exe' : 'release/godocs'))
try {
  const config = join(dir,'config.yaml')
  await writeFile(config,'{}\n')
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith('GODOCS_')))
  const app = supervise()
  try {
    app.start(exe,['-config',config], {
      cwd:dir,
      env:{...env,GODOCS_HOST:'127.0.0.1',GODOCS_PORT:process.env.GODOCS_E2E_PORT || '19816',GODOCS_DATA_DIR:join(dir,'data')},
    })
    process.exitCode = await app.wait()
  } finally { app.stop() }
} finally { await rm(dir,{recursive:true,force:true}) }
