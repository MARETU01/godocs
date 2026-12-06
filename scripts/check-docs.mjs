import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { root } from './paths.mjs'

// Use the Markdown and HTML parsers already pinned by the frontend.
const require = createRequire(new URL('../frontend/package.json', import.meta.url))
const { unified } = require('unified')
const { default: remarkParse } = require('remark-parse')
const { default: remarkGfm } = require('remark-gfm')
const { parseFragment } = require('parse5')
const markdown = unified().use(remarkParse).use(remarkGfm)

const standaloneDocs = ['README.md', 'AGENTS.md', 'frontend/README.md']
const prTemplate = '.github/pull_request_template.md'

async function markdownUnder(dir) {
  const files = []
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const entry = join(dir, item.name)
    if (item.isDirectory()) files.push(...await markdownUnder(entry))
    else if (item.isFile() && extname(entry) === '.md') files.push(entry)
  }
  return files
}

function walk(node, visitor) {
  visitor(node)
  for (const child of node.children ?? node.childNodes ?? []) walk(child, visitor)
}

function headingText(node) {
  if (node.type === 'html') return ''
  return node.value ?? node.alt ?? (node.children ?? []).map(headingText).join('')
}

function slug(text) {
  return text.toLowerCase().trim().replace(/[^\p{L}\p{M}\p{N} _-]/gu, '').replace(/ /g, '-')
}

export function inspectMarkdown(source) {
  const links = []
  const introLinks = []
  const anchors = new Set()
  const headingIDs = new Set()
  const headings = []
  const tree = markdown.parse(source)
  const definitions = new Map()
  walk(tree, node => {
    if (node.type === 'definition' && !definitions.has(node.identifier)) definitions.set(node.identifier, node.url)
  })
  const firstSection = tree.children.find(node => node.type === 'heading' && node.depth === 2)
  const sectionLine = firstSection?.position.start.line ?? Infinity
  const addLink = (url, node) => {
    links.push(url)
    if (node.type !== 'definition' && node.position.start.line < sectionLine) introLinks.push(url)
  }
  walk(tree, node => {
    if (node.type === 'heading') {
      headings.push(node.depth)
      const base = slug(headingText(node))
      let id = base
      for (let i = 1; headingIDs.has(id); i++) id = base + '-' + i
      headingIDs.add(id)
      anchors.add(id)
    }
    if (node.type === 'link' || node.type === 'image' || node.type === 'definition') addLink(node.url, node)
    if (node.type === 'linkReference' && node.position.start.line < sectionLine) introLinks.push(definitions.get(node.identifier))
    if (node.type === 'html') {
      walk(parseFragment(node.value), element => {
        for (const { name, value } of element.attrs ?? []) {
          if (name === 'href' || name === 'src') addLink(value, node)
          if (name === 'id' || (name === 'name' && element.tagName === 'a')) anchors.add(value)
        }
      })
    }
  })
  return { links, introLinks, anchors, headings }
}

const chinese = file => file.endsWith('.zh-CN.md')
const counterpart = file => chinese(file) ? file.replace(/\.zh-CN\.md$/, '.md') : file.replace(/\.md$/, '.zh-CN.md')

export function checkNavigation(repo, file, document, guides, localTargets) {
  const label = relative(repo, file)
  const languagePeer = counterpart(file)
  const peer = guides.get(languagePeer)
  assert(peer, label + ' is missing its language counterpart')
  assert(document.introLinks.includes(basename(languagePeer)), label + ' needs a header link to ' + basename(languagePeer))
  assert.equal(document.headings[0], 1, label + ' must start its headings with a level-one title')
  assert(document.headings.slice(1).every(depth => depth > 1), label + ' has more than one level-one heading')
  assert(document.headings.every((depth, i) => i === 0 || depth <= document.headings[i - 1] + 1), label + ' skips a heading level')
  assert.deepEqual(document.headings, peer.headings, label + ' heading levels differ from its translation')

  const home = join(repo, chinese(file) ? 'README.zh-CN.md' : 'README.md')
  const index = join(repo, 'docs', basename(home))
  if (file === index) {
    for (const guide of guides.keys()) {
      if (guide !== index && guide !== home && chinese(guide) === chinese(file)) {
        assert(localTargets.has(guide), label + ' is missing ' + relative(repo, guide))
      }
    }
  } else {
    assert(localTargets.has(index), label + ' needs a documentation index link')
  }
  if (file !== home) assert(localTargets.has(home), label + ' needs a project README link')

  for (const target of localTargets) {
    if (guides.has(target) && target !== languagePeer) {
      assert.equal(chinese(target), chinese(file), label + ' links across languages to ' + relative(repo, target))
    }
  }
}

function exactPaths(repo) {
  const directories = new Map()
  return async target => {
    const path = relative(repo, target)
    if (!path) return true
    if (path === '..' || path.startsWith('..' + sep) || isAbsolute(path)) return false
    let dir = repo
    for (const part of path.split(sep)) {
      if (!directories.has(dir)) directories.set(dir, readdir(dir).then(names => new Set(names), () => new Set()))
      if (!(await directories.get(dir)).has(part)) return false
      dir = join(dir, part)
    }
    return true
  }
}

export async function checkDocumentation(repo) {
  const guidePaths = [
    ...await markdownUnder(join(repo, 'docs')),
    ...standaloneDocs.flatMap(file => [join(repo, file), join(repo, counterpart(file))]),
  ].sort()
  const guides = new Map()
  const exists = exactPaths(repo)
  for (const file of guidePaths) {
    assert(await exists(file), relative(repo, file) + ' is missing')
    guides.set(file, inspectMarkdown(await readFile(file, 'utf8')))
  }
  const template = join(repo, prTemplate)
  const documents = new Map([...guides, [template, inspectMarkdown(await readFile(template, 'utf8'))]])
  let count = 0
  for (const [file, document] of documents) {
    const targets = new Set()
    for (const link of document.links) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(link)) continue
      const label = relative(repo, file) + ' -> ' + link
      const [, name, hash] = /^([^#?]*)(?:\?[^#]*)?(?:#(.*))?$/u.exec(link)
      const path = decodeURIComponent(name)
      assert(!path.startsWith('/') && !path.includes('\\') && !isAbsolute(path), label + ' must use a relative path')
      const target = path ? resolve(dirname(file), path) : file
      assert(await exists(target), label + ' has a missing or incorrectly cased target')
      if (hash && extname(target) === '.md') {
        const value = documents.get(target) ?? inspectMarkdown(await readFile(target, 'utf8'))
        assert(value.anchors.has(decodeURIComponent(hash)), label + ' has a missing anchor')
      }
      targets.add(target)
      count++
    }
    if (guides.has(file)) checkNavigation(repo, file, document, guides, targets)
  }
  return { guides: guides.size, links: count }
}

export async function checkToolchains(repo) {
  const read = file => readFile(join(repo, file), 'utf8')
  const [goFile, nodeFile, mod, dockerfile, packageFile, lockFile, ci, release] = await Promise.all([
    '.go-version', '.nvmrc', 'go.mod', 'Dockerfile', 'frontend/package.json',
    'frontend/package-lock.json', '.github/workflows/ci.yml', '.github/workflows/release.yml',
  ].map(read))
  const go = goFile.trim()
  const node = nodeFile.trim()
  const manifest = JSON.parse(packageFile)
  const lock = JSON.parse(lockFile)
  const npm = /^npm@(\d+\.\d+\.\d+)$/.exec(manifest.packageManager ?? '')
  assert(npm, 'frontend/package.json must pin an exact npm version')
  assert.equal(manifest.engines.node, node, 'frontend/package.json Node version')
  assert.equal(lock.packages[''].engines.node, node, 'frontend/package-lock.json Node version')
  assert.equal(/^toolchain go(\S+)$/m.exec(mod)?.[1], go, 'go.mod toolchain version')
  assert.equal(/^ARG GO_VERSION=(\S+)$/m.exec(dockerfile)?.[1], go, 'Dockerfile Go version')
  assert.equal(/^ARG NODE_VERSION=(\S+)$/m.exec(dockerfile)?.[1], node, 'Dockerfile Node version')
  assert(dockerfile.includes('npm@$(npm --version)') && dockerfile.includes('.packageManager'), 'Dockerfile npm pin validation')
  assert.match(ci, /^\s*node-version-file: \.nvmrc\s*$/m, 'CI Node pin')
  for (const [name, workflow] of [['CI', ci], ['Release', release]]) {
    assert.match(workflow, /^\s*go-version-file: \.go-version\s*$/m, name + ' Go pin')
  }
  for (const file of ['AGENTS.md', 'AGENTS.zh-CN.md', 'docs/DEVELOPMENT.md', 'docs/DEVELOPMENT.zh-CN.md']) {
    const text = await read(file)
    const versions = [...text.matchAll(/\b\d+\.\d+\.\d+\b/g)].map(([version]) => version)
    for (const version of [go, node, npm[1]]) {
      assert(versions.includes(version), file + ' must document toolchain pin ' + version)
    }
  }
}

if (import.meta.main) {
  const results = await checkDocumentation(root)
  await checkToolchains(root)
  console.log('Checked ' + results.guides / 2 + ' bilingual guide pairs, ' + results.links + ' relative links and anchors, and toolchain pins')
}
