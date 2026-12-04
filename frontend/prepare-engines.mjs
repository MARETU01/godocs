import { createHash, randomUUID } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { get as httpsGet } from 'node:https'
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { brotliCompress, constants, gzipSync, gunzipSync } from 'node:zlib'
import { promisify } from 'node:util'
import { assets, assetCache } from './libreoffice-assets.mjs'
import { pandocNotices, pandocNoticeCache, pandocSHA256 } from './pandoc-assets.mjs'
import { editorAssets, editorCache, editorFonts, editorNotices, editorVersion } from './office-editor-assets.mjs'

async function sha256(url) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(url)) hash.update(chunk)
  return hash.digest('hex')
}

async function stage(target, write) {
  await mkdir(new URL('.', target), { recursive: true })
  const temporary = new URL(target.href + '.' + randomUUID() + '.tmp')
  try {
    await write(temporary)
    await rename(temporary, target)
  } finally {
    await rm(temporary, { force: true })
  }
}

async function encodedRange(url, first, last, size, signal) {
  const response = await new Promise((resolve,reject) => {
    const headers = {'Accept-Encoding':'br', Range:`bytes=${first}-${last}`}
    httpsGet(url,{headers,signal},resolve).on('error',reject)
  })
  const length = last - first + 1
  if (response.statusCode !== 206 || response.headers['content-encoding'] !== 'br' ||
      response.headers['content-range'] !== `bytes ${first}-${last}/${size}` ||
      Number(response.headers['content-length']) !== length) {
    response.destroy()
    throw new Error('Unexpected encoded range from the Office asset source')
  }
  const chunks = []
  for await (const chunk of response) chunks.push(chunk)
  const bytes = Buffer.concat(chunks)
  if (bytes.length !== length) throw new Error('Incomplete Office asset range')
  return bytes
}

async function downloadEncoded(target, source, size, signal) {
  // Keep transfers bounded while preserving the exact Brotli bytes the browser receives.
  const partSize = 2 ** 21
  const total = Math.ceil(size / partSize)
  const file = await open(target, 'wx')
  try {
    for (let part = 0; part < total; part += 4) {
      const batch = Array.from({length:Math.min(4,total-part)},async (_,index) => {
        const first = (part + index) * partSize
        const last = Math.min(first + partSize, size) - 1
        const url = new URL(source)
        url.searchParams.set('part', part + index)
        return encodedRange(url,first,last,size,signal)
      })
      const chunks = await Promise.all(batch)
      await file.writeFile(Buffer.concat(chunks))
    }
  } finally {
    await file.close()
  }
}

async function install(directory, [name, url, expected], encodedSize) {
  const target = new URL(name, directory)
  try {
    if (await sha256(target) === expected) return
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  console.log('Fetching browser engine resource ' + target.pathname.split('/').slice(-2).join('/'))
  try {
    await stage(target, async temporary => {
      const signal = AbortSignal.timeout(180_000)
      if (encodedSize) {
        await downloadEncoded(temporary, url, encodedSize, signal)
      } else {
        const response = await fetch(url, { signal })
        if (!response.ok || !response.body) throw new Error('HTTP ' + response.status)
        await pipeline(Readable.fromWeb(response.body), createWriteStream(temporary, { flags: 'wx' }),{signal})
      }
      if (await sha256(temporary) !== expected) throw new Error('SHA-256 mismatch')
    })
  } catch (error) {
    throw new Error('Unable to stage browser engine resource ' + name, { cause: error })
  }
}

if (await sha256(new URL('./node_modules/pandoc-wasm/src/pandoc.wasm', import.meta.url)) !== pandocSHA256) {
  throw new Error('The npm Pandoc WASM binary differs from the pinned upstream Pandoc release')
}
await Promise.all([
  ...assets.map(asset => install(assetCache, asset)),
  ...editorAssets.map(([name, hash, encodedSize]) => install(editorCache, [name,
    'https://cdn.zetaoffice.net/zetaoffice_latest/' + name.replace(/\.br$/, '') + '?godocs-snapshot=' + editorVersion, hash],encodedSize)),
  ...editorFonts.map(asset => install(editorCache, asset)),
  ...editorNotices.map(asset => install(editorCache, asset)),
  ...pandocNotices.map(asset => install(pandocNoticeCache, asset)),
])

// Load the pinned worker script as an external script in each cooperative
// pthread realm. Queue messages until its onmessage handler is installed.
const coop = await readFile(new URL('coop.js', assetCache), 'utf8')
const start = coop.indexOf('      w.importScripts = ')
const end = coop.indexOf('      w.postMessage = ', start)
if (start < 0 || end < 0) throw new Error('Unsupported LibreOffice worker loader')
const browserCoop = (
  coop.slice(0, start) +
  '      const pending = [];\n' +
  "      w.importScripts = (...urls) => { if (urls.length) throw new Error('UNO script loading is disabled'); };\n" +
  coop.slice(end)
).replace(
  "      setTimeout(() => { try { w.importScripts(url); } catch (e) { log('worker load failed', e && e.stack || e); self.onerror && self.onerror(e); } }, 0);",
  `      const script = w.document.createElement('script');
      script.src = url;
      script.onload = () => { for (const notify of pending.splice(0)) notify(); };
      script.onerror = () => self.onerror?.(new Error('Unable to load LibreOffice worker'));
      w.document.body.appendChild(script);
      this.whenLoaded = (notify) => w.onmessage ? notify() : pending.push(notify);`,
).replace('w.onmessage && w.onmessage({ data: msg, ports });', 'this.whenLoaded(() => w.onmessage({ data: msg, ports }));')
if (browserCoop.includes('eval(') || browserCoop.includes('w.importScripts(url)') || !browserCoop.includes('this.whenLoaded =')) {
  throw new Error('Unable to adapt LibreOffice worker loader to CSP')
}
await stage(new URL('coop-browser.js', assetCache), temporary => writeFile(temporary, browserCoop))

function replaceSection(source, start, end, replacement) {
  const first = source.indexOf(start)
  const last = source.indexOf(end, first)
  if (first === -1 || last === -1) throw new Error('Unsupported LibreOffice Emscripten glue')
  return source.slice(0, first) + replacement + source.slice(last)
}

// Use static adapters for the two embind invokers the upstream Emscripten build
// generates with new Function. Match the pinned glue and keep unsafe-eval off.
const glue = gunzipSync(await readFile(new URL('bin/soffice.js.gz', assetCache))).toString('utf8')
const withoutEmbindEval = replaceSection(glue, 'var closureArgs=[humanName,throwBindingError', 'return createNamedFunction(humanName,invokerFn)', `
  function invokerFn(...args) {
    checkArgCount(args.length, minArgs, expectedArgCount, humanName, throwBindingError);
    const destructors = [];
    const wires = [];
    const first = isClassMethodFunc ? 1 : 2;
    for (let i = first; i < argTypes.length; i++) {
      wires.push(argTypes[i].toWireType(destructors, i === 1 ? this : args[i - 2]));
    }
    const result = cppInvokerFunc(cppTargetFunc, ...wires);
    if (needsDestructorStack) runDestructors(destructors);
    else {
      for (let i = first; i < argTypes.length; i++) {
        const destroy = argTypes[i].destructorFunction;
        if (destroy !== null) destroy(wires[i - first]);
      }
    }
    if (returns) return argTypes[0].fromWireType(result);
  }
`)
const browserGlue = replaceSection(withoutEmbindEval, 'var functionBody=`return function (obj, func, destructorsRef, args)', 'var functionName=`methodCaller<', `
  function invokerFunction(obj, func, destructorsRef, args) {
    let offset = 0;
    const values = types.map(type => {
      const value = type.readValueFromPointer(args + offset);
      offset += type.argPackAdvance;
      return value;
    });
    const result = kind === 1 ? Reflect.construct(func, values) : func.apply(obj, values);
    if (!retType.isVoid) return emval_returnValue(retType, destructorsRef, result);
  }
`)
if (/\b(?:eval\(|new Function\()/.test(browserGlue)) throw new Error('Unexpected dynamic code in LibreOffice glue')
await stage(new URL('bin/soffice-browser.js.gz', assetCache), temporary => writeFile(temporary, gzipSync(browserGlue, { level: 9 })))

const editorGlue = await readFile(new URL('soffice.js', editorCache), 'utf8')
const editorInvoker = replaceSection(editorGlue, 'var closureArgs=[humanName,throwBindingError', 'return createNamedFunction(humanName,invokerFn)', `
  function invokerFn(...args) {
    if (args.length !== argCount - 2) {
      throwBindingError('function ' + humanName + ' called with ' + args.length + ' arguments, expected ' + (argCount - 2));
    }
    const destructors = needsDestructorStack ? [] : null;
    const wires = [];
    const first = isClassMethodFunc ? 1 : 2;
    for (let i = first; i < argTypes.length; i++) {
      wires.push(argTypes[i].toWireType(destructors, i === 1 ? this : args[i - 2]));
    }
    const result = cppInvokerFunc(cppTargetFunc, ...wires);
    if (needsDestructorStack) runDestructors(destructors);
    else {
      for (let i = first; i < argTypes.length; i++) {
        const destroy = argTypes[i].destructorFunction;
        if (destroy !== null) destroy(wires[i - first]);
      }
    }
    if (returns) return argTypes[0].fromWireType(result);
  }
`)
const editorBrowserGlue = replaceSection(editorInvoker, 'var functionBody=`return function (obj, func, destructorsRef, args)', 'var functionName=`methodCaller<', `
  function invokerFunction(obj, func, destructorsRef, args) {
    let offset = 0;
    const values = types.map(type => {
      const value = type.readValueFromPointer(args + offset);
      offset += type.argPackAdvance;
      return value;
    });
    const result = kind === 1 ? Reflect.construct(func, values) : func.apply(obj, values);
    if (!retType.isVoid) return emval_returnValue(retType, destructorsRef, result);
  }
`)
if (/\b(?:eval\(|new Function\(|newFunc\(Function)/.test(editorBrowserGlue)) {
  throw new Error('Unexpected dynamic code in ZetaOffice glue')
}
await stage(new URL('soffice-browser.js', editorCache), temporary => writeFile(temporary, editorBrowserGlue))
const [font] = editorFonts[0]
await stage(new URL(font + '.br', editorCache), async temporary => {
  const data = await readFile(new URL(font, editorCache))
  const compressed = await promisify(brotliCompress)(data, {params:{[constants.BROTLI_PARAM_QUALITY]:5}})
  await writeFile(temporary, compressed)
})
