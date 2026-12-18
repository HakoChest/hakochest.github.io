import assert from 'node:assert/strict'
import test from 'node:test'
import {
  analyzeBookContent,
  checkLocalLinks,
  extractLinkTargets,
  normalizeDocTarget,
  stripFencedCode,
} from '../scripts/lib/content.mjs'
import { removeUnloadWorkaround } from '../scripts/lib/generated-assets.mjs'

function bookFiles(pages) {
  return new Map([
    [
      'SUMMARY.md',
      ['# Summary', ...pages.map(([name]) => `- [${name}](./${name})`)].join('\n'),
    ],
    ...pages,
  ])
}

test('valid linked pages and nested relative links pass', () => {
  const files = bookFiles([
    ['index.md', '# Home\n\nSee [Intro](guide/intro.md).'],
    ['guide/intro.md', '# Intro\n\nReturn [Home](../index.md).'],
  ])
  const result = analyzeBookContent({ files })
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.pages, ['index.md', 'guide/intro.md'])
})

test('validation reports missing, orphan, duplicate, and title-only pages', () => {
  const files = new Map([
    [
      'SUMMARY.md',
      '# Summary\n- [Missing](./missing.md)\n- [Only](./only.md)\n- [Only again](./only.md)',
    ],
    ['only.md', '# Only a title'],
    ['orphan.md', '# Orphan\n\nThis page is not in SUMMARY.'],
  ])
  const { errors } = analyzeBookContent({ files })
  assert.ok(errors.some((error) => error.includes('指向不存在的页面: missing.md')))
  assert.ok(errors.some((error) => error.includes('页面重复出现: only.md')))
  assert.ok(errors.some((error) => error.includes('只有标题或空内容')))
  assert.ok(errors.some((error) => error.includes('页面未被 SUMMARY.md 引用')))
})

test('broken relative links are reported with their source page', () => {
  const files = bookFiles([
    ['index.md', '# Home\n\n[Broken](missing.md)'],
    ['guide.md', '# Guide\n\n[Escape](../outside.md)'],
  ])
  const { errors } = analyzeBookContent({ files })
  assert.ok(errors.some((error) => error.includes('index.md: 本地链接目标不存在')))
  assert.ok(errors.some((error) => error.includes('guide.md: 链接逃出了文档根目录')))
})

test('content inside fenced code does not trigger link or slop rules', () => {
  const page = [
    '# Example',
    '',
    '```rust',
    'todo!();',
    '[not-a-link](missing.md)',
    '最大速度',
    '```',
  ].join('\n')
  const files = bookFiles([['index.md', page]])
  assert.deepEqual(analyzeBookContent({ files }).errors, [])
})

test('decorative emoji, placeholder promises, and unsupported claims fail', () => {
  const files = bookFiles([
    [
      'index.md',
      '# 标题\n\n🚀 最大速度\n\nTODO 后续补充\n\n敬请期待。',
    ],
  ])
  const { errors } = analyzeBookContent({ files })
  assert.ok(errors.some((error) => error.includes('装饰性 emoji')))
  assert.ok(errors.some((error) => error.includes('TODO/FIXME')))
  assert.ok(errors.some((error) => error.includes('占位承诺')))
  assert.ok(errors.some((error) => error.includes('最大速度')))
})

test('local link extraction ignores external links and anchors', () => {
  const markdown =
    '[web](https://example.test/x) [anchor](#part) [local](./guide.md#part "title") ![img](img/a.png)'
  assert.deepEqual(extractLinkTargets(markdown), [
    'https://example.test/x',
    '#part',
    './guide.md#part',
    'img/a.png',
  ])
  assert.deepEqual(normalizeDocTarget('docs/index.md', './guide.md#part'), {
    path: 'docs/guide.md',
  })
  assert.deepEqual(
    checkLocalLinks({
      relativeFile: 'docs/index.md',
      markdown,
      exists: (target) => target === 'docs/guide.md' || target === 'docs/img/a.png',
    }),
    [],
  )
})

test('stripFencedCode removes backtick and tilde code blocks', () => {
  const markdown = [
    'before',
    '```js',
    'inside',
    '```',
    'middle',
    '~~~',
    'ignored',
    '~~~',
    'after',
  ].join('\n')
  assert.equal(stripFencedCode(markdown), 'before\nmiddle\nafter')
})

test('mdBook unload workaround is removed without touching other code', () => {
  const generated = [
    "'use strict';",
    '// Fix back button cache problem',
    'window.onunload = function() { };',
    '',
    'function keepMe() { return 1; }',
  ].join('\n')
  const cleaned = removeUnloadWorkaround(generated)
  assert.doesNotMatch(cleaned, /onunload/)
  assert.match(cleaned, /function keepMe\(\) \{ return 1; \}/)
})
