import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { setTimeout } from 'node:timers/promises'

const base = (process.env.GODOCS_SMOKE_URL || 'http://127.0.0.1:9816') + '/api/v1'
const phase = process.argv[2] || 'check'
const statePath = process.argv[3]
const original = '# GoDocs smoke test\n\n**Original revision**.\n'
const edited = '# GoDocs smoke test\n\n**Verified content**.\n'

async function request(path, options) {
  const response = await fetch(base + path,{signal:AbortSignal.timeout(10000),...options})
  assert(response.ok, path + ' returned HTTP ' + response.status)
  return response
}

async function seed() {
  const name = 'smoke-' + randomUUID() + '.md'
  const upload = await request('/uploads?name=' + name,{
    method:'POST',headers:{'Content-Type':'application/octet-stream'},body:original,
  })
  const document = await upload.json()
  const path = '/documents/' + document.id
  try {
    const before = await request(path + '/content')
    assert.equal(await before.text(),original)
    const etag = before.headers.get('etag')
    assert(etag)
    const result = await request(path + '/content',{
      method:'PUT',headers:{'Content-Type':'text/plain','If-Match':etag},body:edited,
    })
    const saved = await result.json()
    assert.notEqual(saved.version.id,document.version.id)
    return {id:document.id,name,initial:document.version.id,current:saved.version.id}
  } catch(error) {
    await request(path,{method:'DELETE'}).catch(() => {})
    throw error
  }
}

async function verify(state, {convert = false, embeddedOnly = false} = {}) {
  const path = '/documents/' + state.id
  const entry = await (await request(path)).json()
  assert.equal(entry.name,state.name)
  assert.equal(entry.version.id,state.current)
  assert.equal(await (await request(path + '/download')).text(),edited)
  const history = await (await request(path + '/versions')).json()
  assert.deepEqual(history.map(item => item.id),[state.current,state.initial])
  assert.equal(await (await request(path + '/versions/' + state.initial + '/download')).text(),original)
  if (!convert) return
  const capabilities = await (await request('/capabilities')).json()
  if (embeddedOnly) {
    const activeCLI = capabilities.operations.flatMap(item=>item.providers)
      .find(provider=>provider.executionTarget === 'external-cli' && provider.available)
    assert(!activeCLI, 'Default image enabled a CLI engine: ' + activeCLI?.id)
  }
  async function result(operation) {
    assert(capabilities.operations.some(item => item.id === operation && item.available))
    const task = await (await request('/conversions',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({operation,documents:[state.id]}),
    })).json()
    for (let attempt=0;attempt<120;attempt++) {
      const detail = await (await request('/tasks/' + task.id)).json()
      if (detail.status === 'succeeded') return request('/tasks/' + task.id + '/result')
      assert(['queued','running'].includes(detail.status), operation + ' failed with ' + detail.error)
      await setTimeout(500)
    }
    throw new Error(operation + ' timed out')
  }
  assert.match(await (await result('md-html')).text(),/<strong>Verified content<\/strong>/)
  assert.equal(capabilities.editorProvider.id, 'zetaoffice-wasm')
  assert.equal(capabilities.editorProvider.builtin, true)
  for (const [operation,id] of [['docx-pdf','libreoffice-wasm'],['md-docx','pandoc-wasm'],['image-txt','tesseract-wasm']]) {
    const provider = capabilities.operations.find(item=>item.id === operation)?.providers.find(item=>item.id === id)
    assert(provider?.builtin && provider.executionTarget === 'browser-wasm', operation + ' must offer a bundled browser engine')
  }
}

if (phase === 'verify-office' && statePath) {
  const entries = (await readFile(statePath,'utf8')).trim().split('\n').map(line=>JSON.parse(line))
  assert.equal(entries.length,3)
  for (const {id,etag,previous,sha256} of entries) {
    const saved = await request('/documents/'+id+'/download')
    assert.equal(saved.headers.get('etag'),etag)
    assert.equal(createHash('sha256').update(Buffer.from(await saved.arrayBuffer())).digest('hex'),sha256)
    const history = await (await request('/documents/'+id+'/versions')).json()
    assert.equal(history[0].source,'office')
    assert(history.some(item=>item.id===previous))
  }
} else if (phase === 'seed' && statePath) {
  const state = await seed()
  await verify(state,{convert:true,embeddedOnly:true})
  await writeFile(statePath,JSON.stringify(state),{flag:'wx'})
} else if (phase === 'verify' && statePath) {
  await verify(JSON.parse(await readFile(statePath,'utf8')))
} else if (phase === 'check' && !statePath) {
  const state = await seed()
  try { await verify(state,{convert:true}) } finally { await request('/documents/' + state.id,{method:'DELETE'}) }
} else {
  throw new Error('Usage: node scripts/smoke.mjs [seed|verify|verify-office STATE_FILE]')
}
console.log('GoDocs smoke ' + phase + ' passed')
