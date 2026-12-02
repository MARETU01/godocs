import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'godocs-dev-'))
const windows = process.platform === 'win32'
const binary = join(dir, windows ? 'godocs.exe' : 'godocs')
const vite = new URL('../frontend/node_modules/vite/bin/vite.js', import.meta.url)
const frontend = new URL('../frontend/', import.meta.url)
const root = new URL('../', import.meta.url)
const children = []
try {
  execFileSync('go', ['build','-o',binary,'./cmd'], {cwd:root,stdio:'inherit'})
  children.push(spawn(binary,[],{cwd:root,stdio:'inherit'}), spawn(process.execPath,[decodeURI(vite.pathname).replace(/^\/(?=[A-Z]:)/i,'')],{cwd:frontend,stdio:'inherit'}))
} catch {
  rmSync(dir,{recursive:true,force:true})
  process.exit(1)
}
function stop() {
  for (const child of children) child.kill()
}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
for(const child of children) {
  child.once('error',stop)
  child.once('exit',(code)=>{ if(code)process.exitCode=code;stop() })
}
await Promise.all(children.map(child=>new Promise(resolve=>child.once('close',resolve))))
rmSync(dir,{recursive:true,force:true})
