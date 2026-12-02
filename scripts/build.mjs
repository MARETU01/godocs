import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { publishAssets } from './assets.mjs'
import { confined, inspect, root } from './paths.mjs'

export const go = process.env.GODOCS_GO || 'go'
const npm = process.env.GODOCS_NPM || 'npm'
const frontend = join(root, 'frontend')

function invoke(executable, args, options) {
  const result = spawnSync(executable, args, { cwd:root, ...options })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(executable + ' ' + args.join(' ') + ' failed (' + (result.signal || result.status) + ')')
  return result.stdout?.trim()
}

function npmCommand(args, options) {
  if (process.platform !== 'win32' || /\.exe$/i.test(npm)) return invoke(npm, args, options)
  const candidates = /[\\/]/.test(npm) ? [dirname(resolve(root,npm))] : [
    dirname(process.execPath), ...(process.env.Path || process.env.PATH || '').split(';'),
  ]
  for (const dir of candidates) {
    const cli = join(dir, 'node_modules/npm/bin/npm-cli.js')
    if (existsSync(cli) && /^(npm|npm\.cmd)$/i.test(npm.split(/[\\/]/).at(-1))) {
      return invoke(process.execPath, [cli, ...args], options)
    }
  }
  throw new Error('Cannot locate npm-cli.js. Set NPM to a native executable or the npm.cmd next to its Node installation.')
}

const capture = {encoding:'utf8', stdio:['ignore','pipe','inherit']}
const stdio = {stdio:'inherit'}

export async function dependencies() {
  const modules = join(frontend,'node_modules')
  const stamp = join(modules,'.godocs-deps')
  await confined(root, stamp)
  const manifest = JSON.parse(await readFile(join(frontend,'package.json'),'utf8'))
  const nodePin = (await readFile(join(root,'.nvmrc'),'utf8')).trim()
  const npmVersion = npmCommand(['--version'],capture)
  if (process.versions.node !== nodePin || manifest.engines.node !== nodePin || manifest.packageManager !== 'npm@' + npmVersion) {
    throw new Error('Use Node ' + nodePin + ' and ' + manifest.packageManager)
  }
  const hash = createHash('sha256').update([nodePin,npmVersion,process.platform,process.arch].join('\n'))
  for (const name of ['.nvmrc','frontend/package.json','frontend/package-lock.json','frontend/.npmrc','.npmrc']) {
    const path = join(root,name)
    hash.update(name).update('\0')
    if (await inspect(path)) hash.update(await readFile(path))
  }
  const wanted = hash.digest('hex') + '\n'
  const marker = await inspect(stamp)
  if (marker && !marker.isFile()) throw new Error('Invalid npm installation marker')
  if (marker && await readFile(stamp,'utf8') === wanted &&
      (await inspect(join(modules,'.package-lock.json')))?.isFile() &&
      (await inspect(join(modules,'vite','package.json')))?.isFile()) return
  await rm(stamp,{force:true})
  npmCommand(['--prefix','frontend','ci'],stdio)
  await writeFile(stamp,wanted,{flag:'wx'})
}

async function assets() {
  await confined(root, join(frontend,'dist'))
  npmCommand(['--prefix','frontend','run','build'],stdio)
  await publishAssets(root,join(frontend,'dist'),join(root,'internal/webassets/dist'))
}

async function binary() {
  const goPin = (await readFile(join(root,'.go-version'),'utf8')).trim()
  if (invoke(go,['env','GOVERSION'],capture) !== 'go' + goPin) {
    throw new Error('Use Go ' + goPin)
  }
  const target = invoke(go,['env','GOOS'],capture)
  const output = resolve(root,process.env.GODOCS_BUILD_OUTPUT || 'release/godocs' + (target === 'windows' ? '.exe' : ''))
  const configDir = join(dirname(output),'config')
  const config = join(configDir,'config.yaml')
  const folder = await inspect(configDir)
  if (folder && !folder.isDirectory()) throw new Error('Output config path must be a directory')
  const template = join(root,'config/config.yaml')
  if (output === template || output === config) throw new Error('Output must be an executable path')
  await mkdir(dirname(output), {recursive:true})
  const existing = await inspect(output)
  if (existing && !existing.isFile()) throw new Error('Output path must be a regular file')
  invoke(go,['build','-trimpath','-ldflags=-s -w','-tags','embedweb','-o',output,'./cmd'],stdio)
  await mkdir(configDir,{recursive:true})
  try { await copyFile(template,config,constants.COPYFILE_EXCL) } catch(error) {
    if (error.code !== 'EEXIST') throw error
  }
  console.log('Built ' + output)
}

const mode = process.argv[2]
switch(mode) {
  case 'deps': await dependencies(); break
  case 'assets': await assets(); break
  case 'binary': await binary(); break
  case 'build': await dependencies(); await assets(); await binary(); break
  default: throw new Error('Usage: node scripts/build.mjs deps|assets|binary|build')
}
