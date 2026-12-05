import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { root } from '../../scripts/paths.mjs'
import { supervise } from '../../scripts/processes.mjs'

export default async function setup() {
  const port = process.env.GODOCS_E2E_PORT || '19816'
  const endpoint = 'http://127.0.0.1:' + port + '/api/v1/health'
  const probe = () => fetch(endpoint, {signal:AbortSignal.timeout(1000)}).catch(() => null)
  const occupied = await probe()
  if (occupied) {
    await occupied.body?.cancel()
    throw new Error('The GoDocs E2E port is already in use: ' + port)
  }

  const dir = await mkdtemp(join(tmpdir(),'godocs-e2e-'))
  const exe = resolve(root, process.env.GODOCS_E2E_BINARY ||
    (process.platform === 'win32' ? 'release/godocs.exe' : 'release/godocs'))
  const app = supervise()
  let exited
  async function teardown() {
    app.stop()
    try { await exited } finally { await rm(dir,{recursive:true,force:true}) }
  }

  try {
    const config = join(dir,'config.yaml')
    await writeFile(config,'{}\n')
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith('GODOCS_')))
    app.start(exe,['-config',config], {
      cwd:dir,
      env:{...env,GODOCS_HOST:'127.0.0.1',GODOCS_PORT:port,GODOCS_DATA_DIR:join(dir,'data'),GODOCS_OPEN_BROWSER:'false'},
    })
    let status
    exited = app.wait().then(code => { status = code })
    const deadline = Date.now() + 90000
    while (Date.now() < deadline) {
      if (status !== undefined) throw new Error('The GoDocs E2E server exited with status ' + status)
      const response = await probe()
      if (response) {
        await response.body?.cancel()
        if (response.ok) return teardown
      }
      await setTimeout(200)
    }
    throw new Error('The GoDocs E2E server did not become ready')
  } catch (error) {
    await teardown()
    throw error
  }
}
