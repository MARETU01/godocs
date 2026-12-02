import assert from 'node:assert/strict'

const base = (process.env.GODOCS_SMOKE_URL || 'http://127.0.0.1:9816') + '/api/v1'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
async function fetchOK(endpoint, options) {
  const response = await fetch(base + endpoint, options)
  assert(response.ok, endpoint + ' returned HTTP ' + response.status)
  return response
}

const caps = await (await fetchOK('/capabilities')).json()
const md = '# GoDocs smoke test\n\n**Verified content**.\n'
const name = 'smoke-' + Date.now() + '.md'
const created = await fetchOK('/uploads?name=' + encodeURIComponent(name), {
  method:'POST', headers:{'Content-Type':'application/octet-stream'}, body:md,
})
const doc = await created.json()
const content = await fetchOK('/documents/' + doc.id + '/content')
assert.equal(await content.text(), md)

async function convert(operation) {
  assert(caps.operations.some(item => item.id === operation && item.available))
  const task = await (await fetchOK('/conversions', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({operation,documents:[doc.id]}),
  })).json()
  for (let attempt = 0; attempt < 100; attempt++) {
    const detail = await (await fetchOK('/tasks/' + task.id)).json()
    if (detail.status === 'succeeded') return fetchOK('/tasks/' + task.id + '/result')
    assert(['queued','running'].includes(detail.status), operation + ' failed with ' + detail.error)
    await sleep(500)
  }
  throw new Error(operation + ' timed out')
}

const html = await convert('md-html')
assert.match(await html.text(), /<h1>GoDocs smoke test<\/h1>/)
if (process.env.GODOCS_SMOKE_FULL === '1') {
  const pdf = await convert('md-pdf')
  const output = Buffer.from(await pdf.arrayBuffer())
  assert.equal(output.subarray(0,5).toString(), '%PDF-')
  assert(output.includes(Buffer.from('%%EOF')))
  const office = await convert('md-docx')
  const zip = Buffer.from(await office.arrayBuffer())
  assert.equal(zip.subarray(0,2).toString(), 'PK')
  assert(zip.includes(Buffer.from('word/document.xml')))
}

await fetchOK('/documents/' + doc.id, {method:'DELETE'})
process.stdout.write('GoDocs smoke workflow passed\n')
