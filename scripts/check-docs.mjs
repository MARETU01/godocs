import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { root } from './paths.mjs'

async function markdownUnder(path) {
  const files = []
  for (const item of await readdir(path,{withFileTypes:true})) {
    const entry = join(path,item.name)
    if (item.isDirectory()) files.push(...await markdownUnder(entry))
    else if (item.isFile() && extname(entry) === '.md') files.push(entry)
  }
  return files
}

const docs = [...await markdownUnder(join(root,'docs')), ...[
  'README.md','README.zh-CN.md','AGENTS.md','frontend/README.md','frontend/README.zh-CN.md',
  'deploy/archive/README.md','deploy/archive/README.zh-CN.md',
].map(path=>join(root,path))]
const contents = new Map()
const normalized = (value) => value.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/ /g,'-')
let count = 0
for (const file of docs) {
  const text = (await readFile(file,'utf8')).replace(/^\s*([`~]{3,})[^\n]*\n[\s\S]*?^\s*\1\s*$/gm,'')
  contents.set(file,text)
}
for (const [file,text] of contents) {
  for (const [, raw] of text.matchAll(/\]\((<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\)/g)) {
    const link = raw.replace(/^<|>$/g,'')
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(link)) continue
    const [name, hash] = link.split('#')
    const target = name ? resolve(dirname(file),decodeURIComponent(name)) : file
    const label = relative(root,file) + ' -> ' + link
    assert(!relative(root,target).startsWith('..'),label)
    const info = await stat(target).catch(() => null)
    assert(info,label)
    if (hash && extname(target) === '.md') {
      const value = contents.get(target) ?? await readFile(target,'utf8')
      const headings = [...value.matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, title])=>normalized(title))
      assert(headings.includes(decodeURIComponent(hash)),label)
    }
    count++
  }
}
const go = (await readFile(join(root,'.go-version'),'utf8')).trim()
const node = (await readFile(join(root,'.nvmrc'),'utf8')).trim()
const manifest = JSON.parse(await readFile(join(root,'frontend/package.json'),'utf8'))
const docker = await readFile(join(root,'Dockerfile'),'utf8')
assert.equal(manifest.engines.node,node)
assert((await readFile(join(root,'go.mod'),'utf8')).includes('toolchain go'+go))
assert(docker.includes('ARG GO_VERSION='+go) && docker.includes('ARG NODE_VERSION='+node))
console.log('Checked '+count+' relative documentation links and toolchain pins')
