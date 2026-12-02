import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = mkdtempSync(join(tmpdir(),'godocs-e2e-'))
const exe = fileURLToPath(new URL(process.platform==='win32' ? '../../release/godocs.exe' : '../../release/godocs',import.meta.url))
const child = spawn(exe,[],{
  cwd:new URL('../../',import.meta.url),stdio:'inherit',
  env:{...process.env,GODOCS_HOST:'127.0.0.1',GODOCS_PORT:process.env.GODOCS_E2E_PORT||'19816',GODOCS_DATA_DIR:dir,GODOCS_PASSWORD:'',
    GODOCS_ONLYOFFICE_URL:'',GODOCS_ONLYOFFICE_INTERNAL_URL:'',GODOCS_ONLYOFFICE_CALLBACK_BASE:'',GODOCS_LIBREOFFICE:''},
})
const stop = () => child.kill()
process.once('SIGTERM',stop)
process.once('SIGINT',stop)
child.once('error',error=>{process.stderr.write(String(error));process.exitCode=1})
child.once('close',code=>{rmSync(dir,{recursive:true,force:true});process.exitCode=code??0})
