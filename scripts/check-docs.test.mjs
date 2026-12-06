import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { checkNavigation, inspectMarkdown } from './check-docs.mjs'

test('Markdown inspection handles localized anchors, duplicate titles, and HTML links', () => {
  const doc = inspectMarkdown([
    '# Guide',
    '',
    'English | [简体中文][translation]',
    '',
    '## 配置 `TLS` 与 HTTP/3',
    '## 配置 `TLS` 与 HTTP/3',
    '',
    '[Configuration](CONFIGURATION.md?source=docs#https-and-http3)',
    '<img src="images/workspace.en.png" alt="Workbench" width="680">',
    '<a id="example"></a>',
    '',
    '```md',
    '## Example only',
    '[Not a document link](missing.md)',
    '```',
    '',
    '[translation]: Guide.zh-CN.md',
  ].join('\n'))
  assert.deepEqual(doc.headings, [1, 2, 2])
  assert.deepEqual(doc.introLinks, ['Guide.zh-CN.md'])
  assert.deepEqual([...doc.anchors], ['guide', '配置-tls-与-http3', '配置-tls-与-http3-1', 'example'])
  assert.deepEqual(doc.links, [
    'CONFIGURATION.md?source=docs#https-and-http3',
    'images/workspace.en.png',
    'Guide.zh-CN.md',
  ])
})

test('navigation requires reachable guides, reciprocal header links, and matching heading levels', () => {
  const repo = resolve('doc-check-test')
  const index = join(repo, 'docs', 'README.md')
  const indexZh = join(repo, 'docs', 'README.zh-CN.md')
  const guide = join(repo, 'docs', 'EXAMPLE.md')
  const home = join(repo, 'README.md')
  const en = inspectMarkdown('# Documentation\n\nEnglish | [简体中文](README.zh-CN.md)\n\n## Tasks\n')
  const zh = inspectMarkdown('# 文档\n\n[English](README.md) | 简体中文\n\n## 任务\n')
  const guides = new Map([[index, en], [indexZh, zh], [guide, en]])
  const complete = new Set([indexZh, home, guide])
  assert.doesNotThrow(() => checkNavigation(repo, index, en, guides, complete))
  assert.throws(() => checkNavigation(repo, index, en, guides, new Set([indexZh, home])), /is missing .*EXAMPLE.md/)
  assert.throws(() => checkNavigation(repo, index, { ...en, introLinks: [] }, guides, complete), /needs a header link/)
  assert.throws(() => checkNavigation(repo, index, { ...en, headings: [1, 2, 3] }, guides, complete), /heading levels differ/)
  guides.delete(indexZh)
  assert.throws(() => checkNavigation(repo, index, en, guides, complete), /missing its language counterpart/)
})
