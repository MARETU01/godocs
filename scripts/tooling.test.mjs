import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { publishAssets } from './assets.mjs'
import { confined } from './paths.mjs'

async function file(path, content) {
  await mkdir(dirname(path),{recursive:true})
  await writeFile(path,content)
}

test('embedded assets survive invalid builds and reject linked paths',async () => {
  const base = await realpath(await mkdtemp(join(tmpdir(),'godocs-build-test-')))
  const outside = await realpath(await mkdtemp(join(tmpdir(),'godocs-build-external-')))
  try {
    const source = join(base,'frontend/dist')
    const target = join(base,'internal/webassets/dist')
    await file(join(target,'index.html'),'previous embedded page')
    await mkdir(source,{recursive:true})
    await assert.rejects(publishAssets(base,source,target))
    assert.equal(await readFile(join(target,'index.html'),'utf8'),'previous embedded page')
    await file(join(source,'index.html'),'new embedded page')
    await file(join(outside,'sentinel.txt'),'outside workspace')
    const link = join(source,'linked')
    await symlink(outside,link,process.platform === 'win32' ? 'junction' : 'dir')
    await assert.rejects(publishAssets(base,source,target),/regular file or directory/)
    assert.equal(await readFile(join(target,'index.html'),'utf8'),'previous embedded page')
    await rm(link)
    await publishAssets(base,source,target)
    assert.equal(await readFile(join(target,'index.html'),'utf8'),'new embedded page')
    await symlink(outside,join(base,'unsafe'),process.platform === 'win32' ? 'junction' : 'dir')
    await assert.rejects(confined(base,join(base,'unsafe','sentinel.txt')),/Unsafe workspace path/)
    assert.equal(await readFile(join(outside,'sentinel.txt'),'utf8'),'outside workspace')
  } finally {
    await rm(base,{recursive:true,force:true})
    await rm(outside,{recursive:true,force:true})
  }
})
